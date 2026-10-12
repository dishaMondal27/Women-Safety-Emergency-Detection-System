"use client";

import React, { useState } from "react";
import { nativeHaptics } from "@/lib/native";

export function SafetyToolsScreen({
  onOpenFakeCall,
  onOpenCheckIn,
  onTriggerSos,
}: {
  onOpenFakeCall: () => void;
  onOpenCheckIn: () => void;
  onTriggerSos: () => void;
}) {
  const [sirenRunning, setSirenRunning] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [stealthMode, setStealthMode] = useState(false);

  const toggleSiren = () => {
    setSirenRunning((prev) => !prev);
    nativeHaptics.heavy();
  };

  const toggleFlashlight = () => {
    setFlashlightOn((prev) => !prev);
    nativeHaptics.light();
  };

  const toggleStealth = () => {
    setStealthMode((prev) => !prev);
    nativeHaptics.medium();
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

      {/* Grid of Tools */}
      <div className="grid grid-cols-2 gap-3">
        {/* Tool 1: Fake Incoming Call */}
        <div
          onClick={onOpenFakeCall}
          className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 flex flex-col justify-between cursor-pointer hover:border-primary/30 transition-all active:scale-98"
        >
          <div className="w-10 h-10 rounded-full bg-secondary-container/40 flex items-center justify-center text-secondary mb-3">
            <span className="material-symbols-outlined text-[22px]">call</span>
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
          className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 flex flex-col justify-between cursor-pointer hover:border-primary/30 transition-all active:scale-98"
        >
          <div className="w-10 h-10 rounded-full bg-primary-fixed dark:bg-primary-container flex items-center justify-center text-primary dark:text-primary-fixed mb-3">
            <span className="material-symbols-outlined text-[22px]">timer</span>
          </div>
          <div>
            <h3 className="text-sm font-bold text-on-surface">Timed Check-in</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Set an auto-SOS countdown if you don&apos;t check in by a deadline.
            </p>
          </div>
          <span className="text-[11px] text-primary dark:text-primary-fixed font-bold mt-3 flex items-center gap-0.5">
            Set Timer →
          </span>
        </div>

        {/* Tool 3: High-Decibel Siren */}
        <div
          onClick={toggleSiren}
          className={`rounded-xl p-4 shadow-sm border transition-all cursor-pointer flex flex-col justify-between active:scale-98 ${
            sirenRunning
              ? "bg-error-container text-error border-error animate-pulse"
              : "bg-surface-container-lowest dark:bg-[#1E1329] border-primary/10 text-on-surface"
          }`}
        >
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${
              sirenRunning ? "bg-error text-white" : "bg-error-container/40 text-error"
            }`}
          >
            <span className="material-symbols-outlined text-[22px]">
              {sirenRunning ? "volume_off" : "volume_up"}
            </span>
          </div>
          <div>
            <h3 className="text-sm font-bold">110dB Alarm</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Audible panic deterrent to attract attention in public spaces.
            </p>
          </div>
          <span className="text-[11px] font-bold mt-3">
            {sirenRunning ? "TAP TO STOP ALARM" : "Sound Alarm →"}
          </span>
        </div>

        {/* Tool 4: Strobe Flashlight */}
        <div
          onClick={toggleFlashlight}
          className={`rounded-xl p-4 shadow-sm border transition-all cursor-pointer flex flex-col justify-between active:scale-98 ${
            flashlightOn
              ? "bg-amber-100 dark:bg-amber-950/60 border-amber-400"
              : "bg-surface-container-lowest dark:bg-[#1E1329] border-primary/10"
          }`}
        >
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${
              flashlightOn ? "bg-amber-500 text-white" : "bg-amber-100 dark:bg-amber-900/40 text-amber-700"
            }`}
          >
            <span className="material-symbols-outlined text-[22px]">flashlight_on</span>
          </div>
          <div>
            <h3 className="text-sm font-bold text-on-surface">Strobe Light</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Pulsing strobe light to disorient attackers in the dark.
            </p>
          </div>
          <span className="text-[11px] text-amber-700 dark:text-amber-300 font-bold mt-3">
            {flashlightOn ? "Turn Off" : "Turn On →"}
          </span>
        </div>
      </div>

      {/* Stealth Mode Row */}
      <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center text-primary dark:text-primary-fixed">
            <span className="material-symbols-outlined text-[20px]">visibility_off</span>
          </div>
          <div>
            <p className="text-xs font-bold text-on-surface">Stealth Blackout Mode</p>
            <p className="text-[11px] text-on-surface-variant">
              Dims screen entirely black while silently streaming audio.
            </p>
          </div>
        </div>
        <button
          onClick={toggleStealth}
          className={`w-12 h-6 rounded-full transition-colors relative ${
            stealthMode ? "bg-primary-container" : "bg-surface-container-highest"
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
              stealthMode ? "right-0.5" : "left-0.5"
            }`}
          />
        </button>
      </div>

      {/* Emergency Escalate Quick Banner */}
      <div
        onClick={onTriggerSos}
        className="rounded-xl bg-gradient-to-r from-tertiary-container to-primary text-white p-4 flex items-center justify-between cursor-pointer shadow-md active:scale-98 transition-all"
      >
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-[28px]">emergency_share</span>
          <div>
            <p className="text-xs font-bold">Instant Emergency Escalation</p>
            <p className="text-[11px] text-rose-200">Tap to instantly launch countdown</p>
          </div>
        </div>
        <span className="material-symbols-outlined text-[20px]">chevron_right</span>
      </div>
    </div>
  );
}
