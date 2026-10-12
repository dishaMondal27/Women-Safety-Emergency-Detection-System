"use client";

import React, { useState } from "react";
import { nativeHaptics } from "@/lib/native";

export function SafetyCheckInModal({
  onClose,
  onCheckInStarted,
}: {
  onClose: () => void;
  onCheckInStarted?: (minutes: number) => void;
}) {
  const [selectedMinutes, setSelectedMinutes] = useState(30);

  const presets = [15, 30, 45, 60, 120];

  const handleStart = () => {
    nativeHaptics.medium();
    if (onCheckInStarted) {
      onCheckInStarted(selectedMinutes);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[400px] bg-surface-container-lowest dark:bg-[#1E1329] rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl border-t sm:border border-primary/20 flex flex-col space-y-4 pb-safe animate-in slide-in-from-bottom duration-300">
        <div className="w-12 h-1.5 bg-outline-variant/40 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[22px]">
              timer
            </span>
            <h2 className="text-base font-bold text-on-surface">Safety Check-In Timer</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <p className="text-xs text-on-surface-variant">
          If you don&apos;t tap &quot;I&apos;m Safe&quot; before this timer expires, an automated alert and your live GPS will be sent to all 4 Guardians.
        </p>

        {/* Minutes Presets */}
        <div className="grid grid-cols-5 gap-1.5 pt-2">
          {presets.map((mins) => (
            <button
              key={mins}
              onClick={() => {
                setSelectedMinutes(mins);
                nativeHaptics.light();
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                selectedMinutes === mins
                  ? "bg-primary-container text-white shadow-sm"
                  : "bg-surface-container-high dark:bg-surface-container text-on-surface hover:bg-surface-container-highest"
              }`}
            >
              {mins}m
            </button>
          ))}
        </div>

        {/* Action Button */}
        <button
          onClick={handleStart}
          className="w-full h-12 rounded-full bg-primary-container text-white font-bold text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 mt-2"
        >
          <span className="material-symbols-outlined text-[18px]">alarm_on</span>
          <span>Arm Timer for {selectedMinutes} Minutes</span>
        </button>
      </div>
    </div>
  );
}
