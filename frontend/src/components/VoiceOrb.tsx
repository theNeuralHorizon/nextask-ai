import React, { useState, useEffect, useRef } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

interface VoiceOrbProps {
  onResponseReceived: (userMessage: string, aiResponse: string) => void;
  isDemoMode: boolean;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({ onResponseReceived, isDemoMode }) => {
  const [status, setStatus] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');
  const [transcript, setTranscript] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const statusRef = useRef(status);
  const handleVoiceQueryRef = useRef<any>(null);

  // Update status ref during render to ensure it is always fresh
  statusRef.current = status;

  useEffect(() => {
    // Initialize Web Speech API Recognition
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setStatus('listening');
        setTranscript('Listening...');
        setError(null);
      };

      rec.onresult = (event: any) => {
        const resultText = event.results[0][0].transcript;
        setTranscript(`" ${resultText} "`);
        handleVoiceQueryRef.current(resultText);
      };

      rec.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error !== 'no-speech') {
          setError(`Speech Error: ${event.error}`);
        }
        setStatus('idle');
      };

      rec.onend = () => {
        if (statusRef.current === 'listening') {
          setStatus('idle');
        }
      };

      recognitionRef.current = rec;
    } else {
      setError('Voice recognition not supported in this browser. Please use Chrome/Edge.');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleListening = () => {
    // Barge-in: If speaking, stop speaking immediately and start listening
    if (status === 'speaking') {
      window.speechSynthesis.cancel();
      try {
        recognitionRef.current?.start();
      } catch (e) {
        console.error('Failed to start speech recognition during barge-in:', e);
        setStatus('idle');
      }
      return;
    }

    if (status === 'listening') {
      recognitionRef.current?.stop();
      setStatus('idle');
    } else {
      try {
        window.speechSynthesis.cancel(); // Stop any pending speech
        recognitionRef.current?.start();
      } catch (e) {
        console.error('Failed to start speech recognition:', e);
      }
    }
  };

  const handleVoiceQuery = async (query: string) => {
    setStatus('thinking');
    setTranscript(`Processing: "${query}"`);

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query, history: [] })
      });

      if (!response.ok) {
        throw new Error('Backend failed to respond');
      }

      const data = await response.json();
      const aiResponse = data.response;
      
      onResponseReceived(query, aiResponse);
      speakResponse(aiResponse);
    } catch (err: any) {
      setError('Could not reach Gemini assistant');
      setStatus('idle');
      console.error(err);
    }
  };

  // Update handleVoiceQuery ref during render to ensure it is always fresh
  handleVoiceQueryRef.current = handleVoiceQuery;

  const speakResponse = (text: string) => {
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    setStatus('speaking');
    setTranscript('Speaking response...');

    // Clean up text (remove asterisks or markdown symbols for clean text-to-speech)
    const cleanText = text.replace(/[*#_`~]/g, '');

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'en-US';
    
    // Choose a high-quality premium voice if available
    const voices = window.speechSynthesis.getVoices();
    const googleVoice = voices.find(v => v.name.includes('Google US English') || v.name.includes('Natural'));
    if (googleVoice) utterance.voice = googleVoice;

    utterance.onend = () => {
      setStatus('idle');
      setTranscript('');
    };

    utterance.onerror = (e) => {
      console.error('Speech synthesis error:', e);
      setStatus('idle');
    };

    speechUtteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const getOrbColorClass = () => {
    switch (status) {
      case 'listening': return 'voice-orb listening';
      case 'thinking': return 'voice-orb';
      case 'speaking': return 'voice-orb';
      default: return 'voice-orb';
    }
  };

  const getOrbIcon = () => {
    switch (status) {
      case 'listening': return '🎙️';
      case 'thinking': return '🧠';
      case 'speaking': return '🔊';
      default: return '🌌';
    }
  };

  const getStatusLabel = () => {
    switch (status) {
      case 'listening': return 'Listening to you...';
      case 'thinking': return 'NexTask is thinking...';
      case 'speaking': return 'NexTask Speaking (Tap to Interrupt)';
      default: return 'Tap Orb to speak with NexTask';
    }
  };

  return (
    <div className="glass-card voice-orb-card">
      <div className="card-header-container" style={{ width: '100%', marginBottom: '10px' }}>
        <span className="card-title">🎙️ AI Voice Companion</span>
        {isDemoMode && <span style={{ fontSize: '11px', color: 'hsl(var(--accent-cyan))', fontWeight: 600 }}>SIMULATED LIVE API</span>}
      </div>

      <div 
        className={getOrbColorClass()} 
        onClick={toggleListening}
        style={{
          background: status === 'listening' 
            ? 'linear-gradient(135deg, #06b6d4, #00f2fe)' 
            : status === 'thinking'
            ? 'linear-gradient(135deg, #8b5cf6, #ec4899)'
            : status === 'speaking'
            ? 'linear-gradient(135deg, #10b981, #059669)'
            : undefined
        }}
      >
        <span style={{ fontSize: '40px', userSelect: 'none' }}>{getOrbIcon()}</span>
      </div>

      <div style={{ marginTop: '16px', width: '100%' }}>
        <div className="voice-status">{getStatusLabel()}</div>
        {transcript && (
          <div className="voice-subtext" style={{ 
            marginTop: '8px', 
            fontStyle: 'italic', 
            background: 'rgba(0,0,0,0.15)',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '13px',
            lineHeight: '1.4',
            maxHeight: '100px',
            overflowY: 'auto'
          }}>
            {transcript}
          </div>
        )}
        {error && (
          <div style={{ color: 'hsl(var(--accent-red))', fontSize: '12px', marginTop: '8px', fontWeight: 500 }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
