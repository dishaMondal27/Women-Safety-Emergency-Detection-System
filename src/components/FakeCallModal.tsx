"use client";

import React, { useState, useEffect, useRef } from "react";
import { Phone, PhoneOff, Mic, Volume2, Grid, AlertCircle, Loader2 } from "lucide-react";
import { nativeHaptics } from "@/lib/native";

export interface FakeCallConfig {
  callerName?: string;
  callerSubtitle?: string;
  avatarUrl?: string;
  voiceScript?: string;
}

interface FakeCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  config?: FakeCallConfig;
}

export function FakeCallModal({ isOpen, onClose, config }: FakeCallModalProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [callState, setCallState] = useState<"ringing" | "connected" | "ended">("ringing");
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(true);

  const ringAudioRef = useRef<AudioContext | null>(null);
  const ringIntervalRef = useRef<any>(null);
  const callTimerRef = useRef<any>(null);
  const autoHangupRef = useRef<any>(null);

  const callerName = config?.callerName || "Mom (Mobile)";
  const callerSubtitle = config?.callerSubtitle || "+91 98765 43210";
  const voiceScript =
    config?.voiceScript ||
    "Hey, where are you? We are parked right outside near the main gate. Come out now, we need to head home.";

  // Web Audio Ringtone Generator (Realistic Phone Ring cadence: 1.5s tone, 3s silence)
  const startRingtone = () => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        setError("Audio output is not supported in this browser environment.");
        return;
      }
      const ctx = new AudioCtx();
      ringAudioRef.current = ctx;

      const playRingBurst = () => {
        if (!ringAudioRef.current || ringAudioRef.current.state === "closed") return;
        try {
          if (ringAudioRef.current.state === "suspended") {
            ringAudioRef.current.resume().catch(() => {});
          }

          const osc1 = ringAudioRef.current.createOscillator();
          const osc2 = ringAudioRef.current.createOscillator();
          const gain = ringAudioRef.current.createGain();

          // Standard dual-frequency telephone ring tone: 440Hz + 480Hz
          osc1.type = "sine";
          osc1.frequency.setValueAtTime(440, ringAudioRef.current.currentTime);
          osc2.type = "sine";
          osc2.frequency.setValueAtTime(480, ringAudioRef.current.currentTime);

          gain.gain.setValueAtTime(0.3, ringAudioRef.current.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ringAudioRef.current.currentTime + 1.8);

          osc1.connect(gain);
          osc2.connect(gain);
          gain.connect(ringAudioRef.current.destination);

          osc1.start();
          osc2.start();
          osc1.stop(ringAudioRef.current.currentTime + 1.8);
          osc2.stop(ringAudioRef.current.currentTime + 1.8);

          // Vibration pattern during ring
          nativeHaptics.heavy();
          if (typeof navigator !== "undefined" && navigator.vibrate) {
            navigator.vibrate([400, 200, 400, 800]);
          }
        } catch (err: any) {
          console.warn("[FakeCall] ring burst error", err);
        }
      };

      playRingBurst();
      ringIntervalRef.current = setInterval(playRingBurst, 3600);
    } catch (err: any) {
      console.warn("[FakeCall] ringtone initialization failed", err);
      setError("Ringtone blocked by browser audio policy. Click unmute or continue silently.");
    }
  };

  const stopRingtone = () => {
    if (ringIntervalRef.current) {
      clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    if (ringAudioRef.current) {
      try {
        ringAudioRef.current.close();
      } catch {}
      ringAudioRef.current = null;
    }
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(0);
    }
  };

  // Play natural TTS voice after call is answered
  const speakVoiceSnippet = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(voiceScript);
      utterance.rate = 1.0;
      utterance.pitch = 1.05;
      utterance.lang = "en-IN";

      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find(
        (v) => v.name.includes("India") || v.name.includes("Female") || v.name.includes("Google")
      );
      if (preferred) {
        utterance.voice = preferred;
      }

      utterance.onend = () => {
        autoHangupRef.current = setTimeout(() => {
          handleHangUp();
        }, 4000);
      };

      utterance.onerror = () => {
        autoHangupRef.current = setTimeout(() => {
          handleHangUp();
        }, 12000);
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      autoHangupRef.current = setTimeout(() => {
        handleHangUp();
      }, 10000);
    }
  };

  // Answer incoming call
  const handleAnswer = () => {
    stopRingtone();
    nativeHaptics.notification("success");
    setCallState("connected");
    setCallDuration(0);

    callTimerRef.current = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    speakVoiceSnippet();
  };

  // Decline or hang up call
  const handleHangUp = React.useCallback(() => {
    stopRingtone();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    if (autoHangupRef.current) {
      clearTimeout(autoHangupRef.current);
      autoHangupRef.current = null;
    }

    setCallState("ended");
    nativeHaptics.heavy();

    setTimeout(() => {
      onClose();
      setCallState("ringing");
      setCallDuration(0);
      setError(null);
    }, 600);
  }, [onClose]);

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      setError(null);
      setCallState("ringing");
      setCallDuration(0);

      // Brief simulated connection latency to demonstrate loading state
      const loadTimer = setTimeout(() => {
        setIsLoading(false);
        startRingtone();
      }, 350);

      const timeout = setTimeout(() => {
        handleHangUp();
      }, 35000);

      return () => {
        clearTimeout(loadTimer);
        clearTimeout(timeout);
        stopRingtone();
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        if (callTimerRef.current) clearInterval(callTimerRef.current);
        if (autoHangupRef.current) clearTimeout(autoHangupRef.current);
      };
    }
  }, [isOpen, handleHangUp]);

  if (!isOpen) return null;

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`;
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-[#0d0f14] text-white flex flex-col justify-between py-12 px-8 select-none font-sans overflow-hidden">
      {/* Loading state indicator */}
      {isLoading && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-primary-fixed animate-spin" />
          <p className="text-xs text-gray-300 font-medium">Preparing simulated incoming call...</p>
        </div>
      )}

      {/* Error state banner if audio restricted */}
      {error && !isLoading && (
        <div className="bg-amber-950/80 border border-amber-600/50 rounded-xl p-3 flex items-center justify-between text-xs text-amber-200 mt-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => {
              setError(null);
              startRingtone();
            }}
            className="px-2 py-1 bg-amber-600 text-white rounded text-[11px] font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top Caller Header (Generic unbranded system phone design) */}
      <div className="flex flex-col items-center text-center pt-8 space-y-3">
        <div className="relative">
          <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-gray-700 to-gray-500 p-0.5 shadow-2xl flex items-center justify-center ring-4 ring-white/10">
            {config?.avatarUrl ? (
              <img
                src={config.avatarUrl}
                alt={callerName}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <div className="w-full h-full rounded-full bg-[#1c202a] flex items-center justify-center text-3xl font-semibold text-gray-200">
                {callerName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight text-white">{callerName}</h2>
          <p className="text-sm font-medium text-gray-400">{callerSubtitle}</p>
          <p className="text-xs font-semibold tracking-wider text-emerald-400">
            {callState === "ringing"
              ? "Incoming call..."
              : callState === "connected"
              ? `Connected • ${formatTime(callDuration)}`
              : "Call Ended"}
          </p>
        </div>
      </div>

      {/* In-Call Controls (Visible during connected state) */}
      {callState === "connected" && (
        <div className="grid grid-cols-3 gap-6 max-w-xs mx-auto py-8">
          <button
            onClick={() => {
              setIsMuted(!isMuted);
              nativeHaptics.light();
            }}
            className={`flex flex-col items-center justify-center p-4 rounded-full transition ${
              isMuted ? "bg-white text-black" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <Mic className="w-6 h-6" />
            <span className="text-[10px] mt-1.5 font-medium">{isMuted ? "Unmute" : "Mute"}</span>
          </button>

          <button
            onClick={() => nativeHaptics.light()}
            className="flex flex-col items-center justify-center p-4 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
          >
            <Grid className="w-6 h-6" />
            <span className="text-[10px] mt-1.5 font-medium">Keypad</span>
          </button>

          <button
            onClick={() => {
              setIsSpeaker(!isSpeaker);
              nativeHaptics.light();
            }}
            className={`flex flex-col items-center justify-center p-4 rounded-full transition ${
              isSpeaker ? "bg-white text-black" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <Volume2 className="w-6 h-6" />
            <span className="text-[10px] mt-1.5 font-medium">Speaker</span>
          </button>
        </div>
      )}

      {/* Bottom Action Controls */}
      <div className="pb-10 w-full max-w-xs mx-auto">
        {callState === "ringing" ? (
          <div className="flex items-center justify-between px-6">
            {/* Decline Button */}
            <div className="flex flex-col items-center space-y-2">
              <button
                onClick={handleHangUp}
                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 active:scale-95 flex items-center justify-center text-white shadow-xl transition"
                aria-label="Decline Call"
              >
                <PhoneOff className="w-7 h-7" />
              </button>
              <span className="text-xs text-gray-400 font-medium">Decline</span>
            </div>

            {/* Accept Button */}
            <div className="flex flex-col items-center space-y-2">
              <button
                onClick={handleAnswer}
                className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 flex items-center justify-center text-white shadow-xl animate-pulse transition"
                aria-label="Accept Call"
              >
                <Phone className="w-7 h-7" />
              </button>
              <span className="text-xs text-gray-400 font-medium">Answer</span>
            </div>
          </div>
        ) : (
          /* End Call Button */
          <div className="flex justify-center">
            <button
              onClick={handleHangUp}
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 active:scale-95 flex items-center justify-center text-white shadow-xl transition"
              aria-label="End Call"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
