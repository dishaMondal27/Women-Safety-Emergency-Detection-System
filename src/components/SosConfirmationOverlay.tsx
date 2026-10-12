"use client";

import React, { useState, useEffect } from "react";
import { nativeHaptics } from "@/lib/native";

export function SosConfirmationOverlay({
  onCancel,
  onEscalateNow,
  countdownSeconds = 5,
}: {
  onCancel: () => void;
  onEscalateNow: () => void;
  countdownSeconds?: number;
}) {
  const [remaining, setRemaining] = useState(countdownSeconds);
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    if (remaining <= 0) return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [remaining]);

  const handleCancel = () => {
    setCancelled(true);
    nativeHaptics.medium();
    setTimeout(() => {
      onCancel();
    }, 200);
  };

  const handleCall112 = () => {
    nativeHaptics.heavy();
    window.location.href = "tel:112";
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#3a060f]/95 backdrop-blur-2xl text-white flex flex-col justify-between py-10 px-6 animate-in fade-in duration-200">
      {/* Top Banner Alert */}
      <div className="flex flex-col items-center text-center space-y-2 pt-4">
        <div className="w-16 h-16 rounded-full bg-tertiary-container flex items-center justify-center text-white shadow-sos animate-pulse ring-4 ring-white/20">
          <span className="material-symbols-outlined text-[36px]">sos</span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white mt-2">
          Emergency Mode Triggered
        </h2>
        <p className="text-xs text-rose-200 max-w-xs">
          GPS coordinates, silent audio feed, and battery telemetry are being dispatched to your 4 Guardians.
        </p>
      </div>

      {/* Center Countdown Pulse */}
      <div className="flex flex-col items-center justify-center my-6">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-4 border-rose-500/30 animate-ping" />
          <div className="w-32 h-32 rounded-full bg-gradient-to-tr from-tertiary-container to-red-600 flex flex-col items-center justify-center shadow-sos">
            <span className="text-5xl font-black font-mono">{remaining}</span>
            <span className="text-[10px] uppercase font-bold tracking-wider text-rose-200">
              Seconds
            </span>
          </div>
        </div>
        <p className="text-xs text-rose-100 font-semibold mt-4">
          Tap CANCEL below if this was an accidental press
        </p>
      </div>

      {/* Actions */}
      <div className="space-y-3 w-full max-w-sm mx-auto pb-4">
        {/* BIG CALL 112 BUTTON */}
        <button
          onClick={handleCall112}
          className="w-full h-14 rounded-full bg-white text-tertiary-container hover:bg-rose-50 font-black text-lg flex items-center justify-center gap-2 shadow-2xl active:scale-[0.98] transition-transform"
        >
          <span className="material-symbols-outlined text-[26px]">call</span>
          <span>CALL 112 (POLICE SOS)</span>
        </button>

        {/* Immediate Escalate */}
        <button
          onClick={onEscalateNow}
          className="w-full h-12 rounded-full bg-tertiary hover:bg-tertiary-container text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all border border-rose-400/30"
        >
          <span className="material-symbols-outlined text-[18px]">broadcast_on_personal</span>
          <span>Broadcast Now (Skip Countdown)</span>
        </button>

        {/* Cancel Button */}
        <button
          onClick={handleCancel}
          disabled={cancelled}
          className="w-full h-12 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">cancel</span>
          <span>I AM SAFE - CANCEL ALERT</span>
        </button>
      </div>
    </div>
  );
}
