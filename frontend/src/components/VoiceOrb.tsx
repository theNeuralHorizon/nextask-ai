import React, { useState, useEffect, useRef, useCallback } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
// Convert http(s) → ws(s) for WebSocket connection
const WS_BASE = API_BASE.replace('https://', 'wss://').replace('http://', 'ws://');

interface VoiceOrbProps {
  onResponseReceived: (userMessage: string, aiResponse: string) => void;
  isDemoMode: boolean;
}

type OrbStatus = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking';

export const VoiceOrb: React.FC<VoiceOrbProps> = ({ onResponseReceived, isDemoMode }) => {
  const [status, setStatus] = useState<OrbStatus>('idle');
  const [transcript, setTranscript] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isWsConnected, setIsWsConnected] = useState(false);

  // Stable refs — never stale in async callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);
  const statusRef = useRef<OrbStatus>('idle');
  const onResponseRef = useRef(onResponseReceived);
  // speakFnRef lets connectWebSocket call speak without depending on it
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
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (canvasRef.current) {
      canvasRef.current.getContext('2d')
        ?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    mediaRecorderRef.current = null;
    analyserRef.current = null;
  }, []);

  // ── connectWebSocket ──────────────────────────────────────────────────────
  const connectWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setStatus('connecting');
    const ws = new WebSocket(`${WS_BASE}/ws/voice`);
    ws.binaryType = 'arraybuffer';
    wsRef.current = ws;

    ws.onopen = () => {
      setIsWsConnected(true);
      setStatus('idle');
      setError(null);
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type: string;
          text?: string;
          demo?: boolean;
        };

        switch (msg.type) {
          case 'thinking':
            setStatus('thinking');
            setTranscript('NexTask is processing your audio...');
            break;

          case 'response':
            setTranscript('');
            if (msg.text) {
              speakFnRef.current?.(msg.text);
              onResponseRef.current('', msg.text);
            }
            break;

          case 'cancelled':
            setStatus('idle');
            setTranscript('');
            break;

          case 'error':
            setError(msg.text ?? 'Unknown error');
            setStatus('idle');
            break;

          case 'status':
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
      if (statusRef.current !== 'listening') setStatus('idle');
    };

    ws.onerror = () => {
      setIsWsConnected(false);
      setError('Voice engine unavailable — tap to retry.');
      setStatus('idle');
    };
  }, []); // stable: no state/prop deps, uses refs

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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const analyser = analyserRef.current;
    const bufLen = analyser.frequencyBinCount;
    const dataArr = new Uint8Array(bufLen);

    const frame = () => {
      if (statusRef.current !== 'listening') return;
      animFrameRef.current = requestAnimationFrame(frame);
      analyser.getByteFrequencyData(dataArr);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barW = (canvas.width / bufLen) * 2;
      let x = 0;

      for (let i = 0; i < bufLen; i++) {
        const barH = (dataArr[i] / 255) * canvas.height * 0.9;
        // Purple → cyan gradient per bar
        const hue = 260 + (i / bufLen) * 50;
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
    setStatus('speaking');
    // Show a truncated preview in the UI
    const preview = text.length > 140 ? `${text.substring(0, 140)}…` : text;
    setTranscript(preview);

    const clean = text.replace(/[*#_`~]/g, '');
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-US';
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const best = voices.find(v =>
      v.name.includes('Google US English') ||
      v.name.includes('Microsoft Aria') ||
      v.name.includes('Natural') ||
      v.name.includes('Samantha')
    );
    if (best) utterance.voice = best;

    utterance.onend = () => { setStatus('idle'); setTranscript(''); };
    utterance.onerror = () => { setStatus('idle'); setTranscript(''); };

    window.speechSynthesis.speak(utterance);
  }, []);

  // Keep speakFnRef in sync so WebSocket onmessage can call it
  speakFnRef.current = speakResponse;

  // ── startRecording ────────────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone API not supported — use Chrome or Edge.');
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

      // Web Audio API analyser for waveform
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Determine best supported MIME type
      const mimeType =
        MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' :
        MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' :
        '';

      const recOptions: MediaRecorderOptions = mimeType ? { mimeType } : {};
      const recorder = new MediaRecorder(stream, recOptions);
      mediaRecorderRef.current = recorder;

      // Stream each chunk to the backend WebSocket
      recorder.ondataavailable = (e: BlobEvent) => {
        if (e.data.size > 0 && wsRef.current?.readyState === WebSocket.OPEN) {
          e.data.arrayBuffer().then(buf => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(buf);
            }
          });
        }
      };

      recorder.start(150); // emit a chunk every 150ms
      setStatus('listening');
      setTranscript('Listening… Tap again to send');
      drawWaveform();

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied.';
      setError(msg);
      setStatus('idle');
    }
  }, [drawWaveform]);

  // ── toggleListening ───────────────────────────────────────────────────────
  const handleOrbClick = async () => {
    // Barge-in: interrupt active TTS and start recording immediately
    if (status === 'speaking') {
      window.speechSynthesis.cancel();
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'cancel' }));
      }
      await startRecording();
      return;
    }

    // Stop recording and send to backend for processing
    if (status === 'listening') {
      stopRecording();
      setStatus('thinking');
      setTranscript('Sending to Gemini…');
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'end_of_speech' }));
      } else {
        setError('Connection lost — tap to reconnect.');
        connectWebSocket();
        setStatus('idle');
      }
      return;
    }

    // Idle: connect if needed and start recording
    if (status === 'idle') {
      if (!isWsConnected) {
        connectWebSocket();
        setTimeout(() => { startRecording(); }, 700);
      } else {
        await startRecording();
      }
    }
  };

  // ── Derived UI values ─────────────────────────────────────────────────────
  const getOrbStyle = () => {
    switch (status) {
      case 'listening': return { background: 'linear-gradient(135deg, #06b6d4, #0ea5e9)' };
      case 'thinking': return { background: 'linear-gradient(135deg, #8b5cf6, #ec4899)' };
      case 'speaking': return { background: 'linear-gradient(135deg, #10b981, #34d399)' };
      case 'connecting': return { background: 'linear-gradient(135deg, #f59e0b, #d97706)' };
      default: return {};
    }
  };

  const getOrbIcon = () => {
    switch (status) {
      case 'listening': return '🎙️';
      case 'thinking': return '🧠';
      case 'speaking': return '🔊';
      case 'connecting': return '⟳';
      default: return '🌌';
    }
  };

  const getStatusLabel = () => {
    switch (status) {
      case 'connecting': return 'Connecting voice engine…';
      case 'listening': return 'Listening… Tap again to send';
      case 'thinking': return 'NexTask is thinking…';
      case 'speaking': return 'Speaking (tap to interrupt)';
      default: return isWsConnected ? 'Tap orb to speak with NexTask' : 'Tap to connect voice';
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="glass-card voice-orb-card">
      {/* Header */}
      <div className="card-header-container" style={{ width: '100%', marginBottom: '10px' }}>
        <span className="card-title">🎙️ AI Voice Companion</span>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {isDemoMode && (
            <span style={{ fontSize: '11px', color: 'hsl(var(--accent-cyan))', fontWeight: 600 }}>
              LIVE AUDIO
            </span>
          )}
          {/* WebSocket connection indicator dot */}
          <span
            title={isWsConnected ? 'Voice engine connected' : 'Voice engine disconnected'}
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              display: 'inline-block',
              background: isWsConnected ? '#10b981' : '#6b7280',
              boxShadow: isWsConnected ? '0 0 8px #10b981' : 'none',
              transition: 'all 0.4s ease',
            }}
          />
        </div>
      </div>

      {/* Voice Orb */}
      <div
        className={`voice-orb${status === 'listening' ? ' listening' : ''}`}
        onClick={handleOrbClick}
        style={getOrbStyle()}
        role="button"
        aria-label={getStatusLabel()}
      >
        <span style={{ fontSize: '40px', userSelect: 'none' }}>{getOrbIcon()}</span>
      </div>

      {/* Live Audio Waveform Visualizer */}
      <div style={{
        width: '100%',
        height: status === 'listening' ? '52px' : '0px',
        overflow: 'hidden',
        transition: 'height 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        borderRadius: '10px',
        background: status === 'listening' ? 'rgba(0, 0, 0, 0.25)' : 'transparent',
      }}>
        <canvas
          ref={canvasRef}
          width={300}
          height={52}
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/* Status & Transcript */}
      <div style={{ marginTop: '4px', width: '100%' }}>
        <div className="voice-status">{getStatusLabel()}</div>

        {transcript && (
          <div className="voice-subtext" style={{
            marginTop: '8px',
            fontStyle: 'italic',
            background: 'rgba(0, 0, 0, 0.15)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '13px',
            lineHeight: '1.5',
            maxHeight: '90px',
            overflowY: 'auto',
          }}>
            {transcript}
          </div>
        )}

        {error && (
          <div style={{
            color: '#f87171',
            fontSize: '12px',
            marginTop: '8px',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}>
            ⚠️ {error}
          </div>
        )}
      </div>
    </div>
  );
};
