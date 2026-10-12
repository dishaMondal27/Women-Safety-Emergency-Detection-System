"use client";

import React, { useState } from "react";
import { nativeHaptics } from "@/lib/native";

export function FakeCallScreen({
  onDismiss,
  callerName = "Dad (Mobile)",
  callerNumber = "+91 98765 43210",
}: {
  onDismiss: () => void;
  callerName?: string;
  callerNumber?: string;
}) {
  const [callActive, setCallActive] = useState(false);
  const [callDuration, setCallDuration] = useState("00:00");

  const handleAccept = () => {
    nativeHaptics.medium();
    setCallActive(true);
    let seconds = 0;
    const interval = setInterval(() => {
      seconds++;
      const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
      const secs = String(seconds % 60).padStart(2, "0");
      setCallDuration(`${mins}:${secs}`);
    }, 1000);
    return () => clearInterval(interval);
  };

  const handleReject = () => {
    nativeHaptics.heavy();
    onDismiss();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0914] text-white flex flex-col justify-between py-12 px-6 select-none font-sans">
      {/* Caller Header (Clean unbranded system style) */}
      <div className="flex flex-col items-center text-center pt-8 space-y-2">
        <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-gray-700 to-gray-500 flex items-center justify-center text-white text-3xl font-bold shadow-2xl ring-4 ring-white/10">
          <span className="material-symbols-outlined text-[44px]">person</span>
        </div>
        <h2 className="text-2xl font-semibold tracking-wide text-white mt-4">{callerName}</h2>
        <p className="text-sm text-gray-400 font-mono tracking-wider">{callerNumber}</p>
        <p className="text-xs text-emerald-400 tracking-wider font-medium">
          {callActive ? `Call in progress • ${callDuration}` : "Incoming Call..."}
        </p>
      </div>

      {/* In-call controls */}
      {callActive && (
        <div className="grid grid-cols-3 gap-6 max-w-xs mx-auto py-8">
          <div className="flex flex-col items-center gap-1 text-gray-300">
            <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">mic_off</span>
            </div>
            <span className="text-[11px]">Mute</span>
          </div>
          <div className="flex flex-col items-center gap-1 text-gray-300">
            <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">dialpad</span>
            </div>
            <span className="text-[11px]">Keypad</span>
          </div>
          <div className="flex flex-col items-center gap-1 text-gray-300">
            <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">volume_up</span>
            </div>
            <span className="text-[11px]">Speaker</span>
          </div>
        </div>
      )}

      {/* Answer / Decline Slider or Buttons */}
      <div className="w-full flex items-center justify-around pb-8 max-w-xs mx-auto">
        {!callActive ? (
          <>
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={handleReject}
                aria-label="Decline Call"
                className="w-18 h-18 w-[68px] h-[68px] rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg active:scale-90 transition-transform"
              >
                <span className="material-symbols-outlined text-[32px]">call_end</span>
              </button>
              <span className="text-xs text-gray-300 font-medium">Decline</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                onClick={handleAccept}
                aria-label="Accept Call"
                className="w-[68px] h-[68px] rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg active:scale-90 transition-transform animate-pulse"
              >
                <span className="material-symbols-outlined text-[32px]">call</span>
              </button>
              <span className="text-xs text-gray-300 font-medium">Accept</span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={handleReject}
              aria-label="End Call"
              className="w-[72px] h-[72px] rounded-full bg-red-600 text-white flex items-center justify-center shadow-2xl active:scale-90 transition-transform"
            >
              <span className="material-symbols-outlined text-[34px]">call_end</span>
            </button>
            <span className="text-xs text-gray-300 font-medium">End Call</span>
          </div>
        )}
      </div>
    </div>
  );
}
