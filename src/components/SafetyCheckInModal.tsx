"use client";

import React, { useState } from "react";
import { nativeHaptics } from "@/lib/native";
import { Timer, ShieldCheck, PlusCircle, AlertCircle, Loader2, X } from "lucide-react";

export interface SafetyCheckInModalProps {
  isOpen?: boolean;
  onClose: () => void;
  onTriggerSos: () => void;
  checkInRemaining: number | null; // in seconds, null if not armed
  onStartCheckIn: (minutes: number) => void | Promise<void>;
  onCancelCheckIn: () => void | Promise<void>;
  onExtendCheckIn: (extraMinutes: number) => void | Promise<void>;
}

export function SafetyCheckInModal({
  isOpen = true,
  onClose,
  onTriggerSos,
  checkInRemaining,
  onStartCheckIn,
  onCancelCheckIn,
  onExtendCheckIn,
}: SafetyCheckInModalProps) {
  const [selectedMinutes, setSelectedMinutes] = useState(30);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const presets = [15, 30, 45, 60, 120];

  if (!isOpen) return null;

  const handleStart = async () => {
    try {
      setError(null);
      setIsLoading(true);
      nativeHaptics.heavy();

      if (selectedMinutes <= 0 || selectedMinutes > 720) {
        throw new Error("Please select a valid check-in duration (between 15 and 720 minutes).");
      }

      await onStartCheckIn(selectedMinutes);
      setIsLoading(false);
    } catch (err: any) {
      setIsLoading(false);
      setError(err.message || "Failed to arm safety check-in timer.");
    }
  };

  const handleExtend = async (mins: number) => {
    try {
      setError(null);
      setIsLoading(true);
      nativeHaptics.medium();
      await onExtendCheckIn(mins);
      setIsLoading(false);
    } catch (err: any) {
      setIsLoading(false);
      setError(err.message || "Failed to extend timer.");
    }
  };

  const handleSafe = async () => {
    try {
      setError(null);
      setIsLoading(true);
      nativeHaptics.notification("success");
      await onCancelCheckIn();
      setIsLoading(false);
      onClose();
    } catch (err: any) {
      setIsLoading(false);
      setError(err.message || "Failed to confirm safe check-in.");
    }
  };

  // Format seconds into HH:MM:SS or MM:SS
  const formatCountdown = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");

    if (hours > 0) {
      return `${hours}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
  };

  const isArmed = checkInRemaining !== null && checkInRemaining > 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-[420px] bg-surface-container-lowest dark:bg-[#1E1329] rounded-t-2xl sm:rounded-2xl p-6 shadow-2xl border-t sm:border border-primary/20 flex flex-col space-y-5 pb-safe animate-in slide-in-from-bottom duration-300">
        <div className="w-12 h-1.5 bg-outline-variant/40 rounded-full mx-auto sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-primary-container/20 flex items-center justify-center text-primary dark:text-primary-fixed">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-on-surface">Timed Check-In</h2>
              <p className="text-[11px] text-on-surface-variant">
                {isArmed ? "Active safety timer monitoring" : "Automatic SOS countdown"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className="bg-error-container/40 border border-error/30 rounded-xl p-3 flex items-center gap-2.5 text-xs text-error">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="flex-1">{error}</span>
          </div>
        )}

        {isArmed ? (
          /* ACTIVE COUNTDOWN VIEW */
          <div className="flex flex-col items-center text-center space-y-4 py-2">
            <div className="relative w-40 h-40 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-primary/20 animate-pulse" />
              <div className="w-34 h-34 w-[136px] h-[136px] rounded-full bg-surface-container-high dark:bg-surface-container flex flex-col items-center justify-center shadow-inner">
                <span className="text-3xl font-extrabold font-mono tracking-wider text-primary dark:text-primary-fixed">
                  {formatCountdown(checkInRemaining)}
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant mt-1">
                  Remaining
                </span>
              </div>
            </div>

            <p className="text-xs text-on-surface-variant px-4">
              Tap <span className="font-bold text-emerald-500">&quot;I&apos;m Safe&quot;</span> when you arrive safely.
              If the timer reaches 00:00, emergency SOS will be dispatched automatically.
            </p>

            {/* Actions */}
            <div className="w-full space-y-2.5 pt-2">
              <button
                onClick={handleSafe}
                disabled={isLoading}
                className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>I&apos;m Safe (Disarm Timer)</span>
              </button>

              <button
                onClick={() => handleExtend(15)}
                disabled={isLoading}
                className="w-full h-11 rounded-xl bg-surface-container-high hover:bg-surface-container-highest active:scale-98 text-on-surface font-semibold text-xs border border-primary/10 transition-all flex items-center justify-center gap-1.5"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                ) : (
                  <PlusCircle className="w-4 h-4 text-primary" />
                )}
                <span>Extend 15 min</span>
              </button>
            </div>
          </div>
        ) : (
          /* DURATION PICKER VIEW */
          <div className="space-y-4">
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Set a check-in duration for your commute or walk. If you haven&apos;t confirmed you are safe before the deadline,
              an immediate emergency alert and live GPS link will be sent to your guardians.
            </p>

            {/* Duration Presets */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2 block">
                Select Duration
              </label>
              <div className="grid grid-cols-5 gap-2">
                {presets.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setSelectedMinutes(mins);
                      nativeHaptics.light();
                    }}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                      selectedMinutes === mins
                        ? "bg-primary-container text-white shadow-md ring-2 ring-primary/30"
                        : "bg-surface-container-high dark:bg-surface-container text-on-surface hover:bg-surface-container-highest"
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Start / Arm Button */}
            <button
              onClick={handleStart}
              disabled={isLoading}
              className="w-full h-12 rounded-xl bg-primary-container hover:bg-primary/90 active:scale-98 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 mt-3"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Arming Timer...</span>
                </>
              ) : (
                <>
                  <Timer className="w-4 h-4" />
                  <span>Arm Timer for {selectedMinutes} Minutes</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
