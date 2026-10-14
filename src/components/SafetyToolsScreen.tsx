"use client";

import React, { useState, useEffect, useRef } from "react";
import { nativeHaptics, isNative } from "@/lib/native";
import {
  Volume2,
  VolumeX,
  Zap,
  EyeOff,
  Phone,
  Timer,
  AlertTriangle,
  Loader2,
  AlertCircle,
  X,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";

export function SafetyToolsScreen({
  onOpenFakeCall,
  onOpenCheckIn,
  onTriggerSos,
  checkInRemaining,
}: {
  onOpenFakeCall: () => void;
  onOpenCheckIn: () => void;
  onTriggerSos: () => void;
  checkInRemaining?: number | null;
}) {
  // Tool 3: 110dB Alarm State
  const [sirenRunning, setSirenRunning] = useState(false);
  const [alarmLoading, setAlarmLoading] = useState(false);
  const [alarmError, setAlarmError] = useState<string | null>(null);
  const sirenAudioRef = useRef<AudioContext | null>(null);
  const sirenOscRef = useRef<OscillatorNode | null>(null);
  const sirenIntervalRef = useRef<any>(null);

  // Tool 4: Strobe Light State
  const [strobeRunning, setStrobeRunning] = useState(false);
  const [strobeLoading, setStrobeLoading] = useState(false);
  const [strobeError, setStrobeError] = useState<string | null>(null);
  const [strobeFlashWhite, setStrobeFlashWhite] = useState(false);
  const strobeIntervalRef = useRef<any>(null);
  const videoTrackRef = useRef<MediaStreamTrack | null>(null);

  // Tool 5: Stealth Blackout Mode State
  const [stealthMode, setStealthMode] = useState(false);
  const [stealthLoading, setStealthLoading] = useState(false);
  const [stealthError, setStealthError] = useState<string | null>(null);
  const [stealthHintVisible, setStealthHintVisible] = useState(false);
  const lastTapRef = useRef<number>(0);

  // -------------------------------------------------------------
  // Tool 3: Web Audio API Emergency Siren Engine
  // -------------------------------------------------------------
  const startSiren = async () => {
    try {
      setAlarmLoading(true);
      setAlarmError(null);

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        throw new Error("Web Audio API is not supported on this device/browser.");
      }

      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      sirenAudioRef.current = ctx;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Sharp, piercing sawtooth waveform for 110dB acoustic alarm
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(700, ctx.currentTime);

      gain.gain.setValueAtTime(0.85, ctx.currentTime);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      sirenOscRef.current = osc;

      // Frequency sweep between 650Hz and 1350Hz every 350ms
      let sweepHigh = true;
      sirenIntervalRef.current = setInterval(() => {
        if (!sirenAudioRef.current || !sirenOscRef.current || sirenAudioRef.current.state === "closed") {
          return;
        }
        try {
          const now = sirenAudioRef.current.currentTime;
          if (sweepHigh) {
            sirenOscRef.current.frequency.exponentialRampToValueAtTime(1350, now + 0.35);
          } else {
            sirenOscRef.current.frequency.exponentialRampToValueAtTime(650, now + 0.35);
          }
          sweepHigh = !sweepHigh;
        } catch {}
      }, 350);

      setSirenRunning(true);
      setAlarmLoading(false);
      nativeHaptics.heavy();
    } catch (err: any) {
      setAlarmLoading(false);
      setAlarmError(err.message || "Failed to start audio alarm siren.");
      stopSiren();
    }
  };

  const stopSiren = () => {
    if (sirenIntervalRef.current) {
      clearInterval(sirenIntervalRef.current);
      sirenIntervalRef.current = null;
    }
    if (sirenOscRef.current) {
      try {
        sirenOscRef.current.stop();
        sirenOscRef.current.disconnect();
      } catch {}
      sirenOscRef.current = null;
    }
    if (sirenAudioRef.current) {
      try {
        sirenAudioRef.current.close();
      } catch {}
      sirenAudioRef.current = null;
    }
    setSirenRunning(false);
    nativeHaptics.medium();
  };

  // Cleanup siren on unmount
  useEffect(() => {
    return () => {
      stopSiren();
    };
  }, []);

  // -------------------------------------------------------------
  // Tool 4: High-Frequency Strobe Flashlight Engine
  // -------------------------------------------------------------
  const startStrobe = async () => {
    try {
      setStrobeLoading(true);
      setStrobeError(null);

      // Only attempt native camera torch if running inside Capacitor native platform
      if (isNative()) {
        try {
          if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            const stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: "environment" },
            });
            const track = stream.getVideoTracks()[0];
            videoTrackRef.current = track;

            const capabilities = (track.getCapabilities && (track.getCapabilities() as any)) || {};
            if (capabilities.torch) {
              await (track.applyConstraints as any)({ advanced: [{ torch: true }] });
            }
          }
        } catch (torchErr) {
          console.warn("[Strobe] Native flashlight unavailable, falling back to full-screen strobe overlay:", torchErr);
        }
      }

      setStrobeRunning(true);
      setStrobeLoading(false);
      nativeHaptics.heavy();

      // Alternating screen strobe pulse at ~10Hz (100ms)
      strobeIntervalRef.current = setInterval(() => {
        setStrobeFlashWhite((prev) => !prev);
      }, 100);
    } catch (err: any) {
      setStrobeLoading(false);
      setStrobeError(err.message || "Failed to activate strobe light.");
      stopStrobe();
    }
  };

  const stopStrobe = () => {
    if (strobeIntervalRef.current) {
      clearInterval(strobeIntervalRef.current);
      strobeIntervalRef.current = null;
    }
    if (videoTrackRef.current) {
      try {
        (videoTrackRef.current.applyConstraints as any)({ advanced: [{ torch: false }] }).catch(() => {});
        videoTrackRef.current.stop();
      } catch {}
      videoTrackRef.current = null;
    }
    setStrobeRunning(false);
    setStrobeFlashWhite(false);
    nativeHaptics.medium();
  };

  useEffect(() => {
    return () => {
      stopStrobe();
    };
  }, []);

  // -------------------------------------------------------------
  // Tool 5: Stealth Blackout Mode Engine (Exits on double-tap)
  // -------------------------------------------------------------
  const activateStealth = async () => {
    try {
      setStealthLoading(true);
      setStealthError(null);
      nativeHaptics.heavy();

      // Brief transition delay
      await new Promise((resolve) => setTimeout(resolve, 250));

      setStealthLoading(false);
      setStealthMode(true);
      setStealthHintVisible(true);

      // Hint auto-fades within 1.5s leaving pure pitch-black screen
      setTimeout(() => {
        setStealthHintVisible(false);
      }, 1500);
    } catch (err: any) {
      setStealthLoading(false);
      setStealthError(err.message || "Failed to enter stealth blackout mode.");
    }
  };

  const handleBlackoutTap = () => {
    const now = Date.now();
    const timeSinceLast = now - lastTapRef.current;

    if (timeSinceLast > 0 && timeSinceLast < 450) {
      // Double tap confirmed! Exit stealth mode
      nativeHaptics.heavy();
      setStealthMode(false);
      setStealthHintVisible(false);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
      // Show subtle hint briefly on single tap so user knows to double-tap
      setStealthHintVisible(true);
      setTimeout(() => {
        setStealthHintVisible(false);
      }, 1200);
    }
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col w-full px-4 py-3 space-y-4">
      {/* Header */}
      <div className="bg-surface-container-low dark:bg-surface-container/60 rounded-2xl p-4 shadow-sm border border-primary/10">
        <h1 className="text-xl font-bold text-on-surface">Safety Arsenal</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Proactive rapid-response tools engineered for discretion and instant deterrence.
        </p>
      </div>

      {/* Global Error Banner if any tool errors */}
      {(alarmError || strobeError || stealthError) && (
        <div className="bg-error-container/40 border border-error/30 rounded-xl p-3 flex items-center justify-between text-xs text-error">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{alarmError || strobeError || stealthError}</span>
          </div>
          <button
            onClick={() => {
              setAlarmError(null);
              setStrobeError(null);
              setStealthError(null);
            }}
            className="p-1 hover:bg-error-container rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Grid of Tools */}
      <div className="grid grid-cols-2 gap-3">
        {/* Tool 1: Fake Incoming Call */}
        <div
          onClick={onOpenFakeCall}
          className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 flex flex-col justify-between cursor-pointer hover:border-primary/30 transition-all active:scale-98"
        >
          <div className="w-10 h-10 rounded-full bg-secondary-container/40 flex items-center justify-center text-secondary mb-3">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-on-surface">Fake Call</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Simulate an incoming phone call to exit uncomfortable situations.
            </p>
          </div>
          <span className="text-[11px] text-secondary font-bold mt-3 flex items-center gap-0.5">
            Launch Call →
          </span>
        </div>

        {/* Tool 2: Safety Check-in Timer */}
        <div
          onClick={onOpenCheckIn}
          className={`rounded-xl p-4 shadow-sm border transition-all cursor-pointer flex flex-col justify-between active:scale-98 ${
            checkInRemaining !== null && checkInRemaining !== undefined && checkInRemaining > 0
              ? "bg-primary-container/20 border-primary text-primary dark:text-primary-fixed ring-2 ring-primary/20"
              : "bg-surface-container-lowest dark:bg-[#1E1329] border-primary/10 text-on-surface hover:border-primary/30"
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-primary-fixed dark:bg-primary-container flex items-center justify-center text-primary dark:text-primary-fixed mb-3">
            <Timer className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-on-surface">Timed Check-in</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              {checkInRemaining !== null && checkInRemaining !== undefined && checkInRemaining > 0
                ? "Active auto-SOS countdown running."
                : "Set an auto-SOS countdown if you don't check in by a deadline."}
            </p>
          </div>
          <span className="text-[11px] text-primary dark:text-primary-fixed font-bold mt-3 flex items-center gap-0.5">
            {checkInRemaining !== null && checkInRemaining !== undefined && checkInRemaining > 0
              ? `Active: ${formatSeconds(checkInRemaining)} (Tap) →`
              : "Set Timer →"}
          </span>
        </div>

        {/* Tool 3: 110dB High-Decibel Siren */}
        <div
          onClick={() => {
            if (sirenRunning) {
              stopSiren();
            } else {
              startSiren();
            }
          }}
          className={`rounded-xl p-4 shadow-sm border transition-all cursor-pointer flex flex-col justify-between active:scale-98 ${
            sirenRunning
              ? "bg-error-container text-error border-error animate-pulse shadow-sos"
              : "bg-surface-container-lowest dark:bg-[#1E1329] border-primary/10 text-on-surface hover:border-error/30"
          }`}
        >
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${
              sirenRunning ? "bg-error text-white" : "bg-error-container/40 text-error"
            }`}
          >
            {alarmLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : sirenRunning ? (
              <VolumeX className="w-5 h-5" />
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold">110dB Alarm</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Audible panic deterrent to attract immediate attention in public spaces.
            </p>
          </div>
          <span className="text-[11px] font-bold mt-3 text-error">
            {alarmLoading ? "Arming siren..." : sirenRunning ? "TAP TO STOP ALARM" : "Sound Alarm →"}
          </span>
        </div>

        {/* Tool 4: Strobe Light */}
        <div
          onClick={() => {
            if (strobeRunning) {
              stopStrobe();
            } else {
              startStrobe();
            }
          }}
          className={`rounded-xl p-4 shadow-sm border transition-all cursor-pointer flex flex-col justify-between active:scale-98 ${
            strobeRunning
              ? "bg-amber-100 dark:bg-amber-950/60 border-amber-400"
              : "bg-surface-container-lowest dark:bg-[#1E1329] border-primary/10 hover:border-amber-400/30"
          }`}
        >
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${
              strobeRunning ? "bg-amber-500 text-white animate-ping" : "bg-amber-100 dark:bg-amber-900/40 text-amber-700"
            }`}
          >
            {strobeLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Zap className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-on-surface">Strobe Light</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Pulsing strobe light to disorient attackers in the dark.
            </p>
          </div>
          <span className="text-[11px] text-amber-700 dark:text-amber-300 font-bold mt-3">
            {strobeLoading ? "Preparing..." : strobeRunning ? "Turn Off" : "Turn On →"}
          </span>
        </div>
      </div>

      {/* Tool 5: Stealth Blackout Mode Row */}
      <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center text-primary dark:text-primary-fixed">
            {stealthLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <EyeOff className="w-5 h-5" />
            )}
          </div>
          <div>
            <p className="text-xs font-bold text-on-surface">Stealth Blackout Mode</p>
            <p className="text-[11px] text-on-surface-variant">
              Dims screen completely black. Double-tap screen to exit.
            </p>
          </div>
        </div>
        <button
          onClick={activateStealth}
          disabled={stealthLoading}
          className="px-3.5 py-1.5 rounded-full bg-primary-container text-white text-xs font-bold hover:bg-primary transition-all active:scale-95 shadow-sm flex items-center gap-1.5"
        >
          {stealthLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          <span>Activate</span>
        </button>
      </div>

      {/* Emergency Escalate Quick Banner */}
      <div
        onClick={onTriggerSos}
        className="rounded-xl bg-gradient-to-r from-tertiary-container to-primary text-white p-4 flex items-center justify-between cursor-pointer shadow-md active:scale-98 transition-all"
      >
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-7 h-7 text-white" />
          <div>
            <p className="text-xs font-bold">Instant Emergency Escalation</p>
            <p className="text-[11px] text-rose-200">Tap to instantly launch countdown</p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5" />
      </div>

      {/* ======================================================== */}
      {/* FULL SCREEN OVERLAYS                                     */}
      {/* ======================================================== */}

      {/* 110dB Alarm Active Full-Screen Modal */}
      {sirenRunning && (
        <div className="fixed inset-0 z-[9999] bg-red-950/95 backdrop-blur-xl text-white flex flex-col justify-between py-12 px-6 animate-pulse select-none">
          <div className="flex flex-col items-center text-center space-y-3 pt-8">
            <div className="w-20 h-20 rounded-full bg-red-600 flex items-center justify-center shadow-2xl animate-ping">
              <Volume2 className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white mt-4">
              110dB ALARM SOUNDING
            </h2>
            <p className="text-xs text-rose-200 max-w-xs">
              High-decibel emergency siren is actively emitting sound via the Web Audio API.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center">
            <span className="text-6xl font-black font-mono tracking-wider text-rose-300">
              PANIC
            </span>
            <p className="text-xs text-rose-100 font-bold tracking-widest mt-2 uppercase">
              Audible Deterrent Active
            </p>
          </div>

          <div className="w-full max-w-sm mx-auto pb-8">
            <button
              onClick={stopSiren}
              className="w-full h-16 rounded-full bg-white text-red-700 hover:bg-rose-50 active:scale-95 text-lg font-black tracking-wide shadow-2xl transition-transform flex items-center justify-center gap-2"
            >
              <VolumeX className="w-7 h-7" />
              <span>STOP ALARM</span>
            </button>
          </div>
        </div>
      )}

      {/* Strobe Light Full-Screen Overlay */}
      {strobeRunning && (
        <div
          className={`fixed inset-0 z-[9999] flex flex-col justify-between items-center py-12 px-6 select-none transition-colors duration-75 ${
            strobeFlashWhite ? "bg-white text-black" : "bg-black text-white"
          }`}
        >
          <div className="text-center pt-8">
            <h2 className="text-xl font-black tracking-wide uppercase">
              High-Intensity Strobe
            </h2>
            <p className="text-xs opacity-70 mt-1">Disorienting Flash Active</p>
          </div>

          {/* Centered Big Stop Button */}
          <div className="flex flex-col items-center justify-center">
            <button
              onClick={stopStrobe}
              className={`px-8 py-5 rounded-full font-black text-lg tracking-wider shadow-2xl border-4 active:scale-95 transition-all ${
                strobeFlashWhite
                  ? "bg-red-600 text-white border-black"
                  : "bg-white text-black border-red-600"
              }`}
            >
              STOP STROBE
            </button>
          </div>

          <p className="text-[11px] opacity-75 pb-4 font-mono">
            Tap button to immediately disable strobe
          </p>
        </div>
      )}

      {/* Stealth Blackout Mode Full-Screen Overlay */}
      {stealthMode && (
        <div
          onClick={handleBlackoutTap}
          className="fixed inset-0 z-[99999] bg-black select-none cursor-none flex flex-col items-center justify-center"
        >
          {stealthHintVisible && (
            <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-full border border-white/20 text-white text-xs font-semibold animate-in fade-in duration-200">
              Double-tap anywhere to exit stealth mode
            </div>
          )}
        </div>
      )}
    </div>
  );
}
