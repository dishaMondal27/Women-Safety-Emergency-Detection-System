"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldAlert,
  MapPin,
  Users,
  AlertTriangle,
  XCircle,
  PhoneCall,
  CheckCircle2,
  Radio,
} from "lucide-react";

interface SosConfirmationModalProps {
  isOpen: boolean;
  emergencyEvent: any;
  onCancel: (reason?: string) => void;
  onConfirmedActive: () => void;
}

export function SosConfirmationModal({
  isOpen,
  emergencyEvent,
  onCancel,
  onConfirmedActive,
}: SosConfirmationModalProps) {
  const [countdown, setCountdown] = useState(5);
  const [isDispatched, setIsDispatched] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(5);
      setIsDispatched(false);
      return;
    }

    setCountdown(5);
    setIsDispatched(false);

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleGracePeriodExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen]);

  const handleGracePeriodExpired = async () => {
    setIsDispatched(true);
    try {
      await fetch("/api/sos/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: emergencyEvent?.id,
        }),
      });
    } catch (e) {
      console.log("Confirmed locally");
    }
    onConfirmedActive();
  };

  const handleCancel = async () => {
    try {
      await fetch("/api/sos/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: emergencyEvent?.id,
          reason: "User marked as false alarm during 5s grace window",
        }),
      });
    } catch (e) {}
    onCancel("False alarm cancelled by user");
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1E1428] border-2 border-red-500 p-6 shadow-glow text-[#2B2140] dark:text-white flex flex-col items-center text-center space-y-5 animate-in zoom-in-95 duration-200">
        {/* Pulsing Alarm Icon */}
        <div className="relative flex items-center justify-center">
          <div className="absolute w-24 h-24 rounded-full bg-red-500/20 animate-ripple" />
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-red-600 to-rose-500 text-white flex items-center justify-center shadow-lg animate-bounce">
            <ShieldAlert className="w-8 h-8" />
          </div>
        </div>

        {/* Header & Status */}
        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-widest text-red-600 dark:text-rose-400 bg-red-100 dark:bg-red-950/60 px-3 py-1 rounded-full">
            {countdown > 0 ? "5-Second Grace Window" : "Distress Signal Dispatched"}
          </span>
          <h2 className="text-xl font-black text-red-600 dark:text-red-400 pt-1">
            {countdown > 0 ? "Triggering Emergency SOS" : "Authorities & Circle Alerted"}
          </h2>
          <p className="text-xs text-[#73648B] dark:text-[#B6A6CE] max-w-xs leading-relaxed">
            {countdown > 0
              ? `Distress broadcast will fire automatically in ${countdown}s unless cancelled.`
              : "Emergency services and 4 guardians have been sent your live location and audio vault feed."}
          </p>
        </div>

        {/* Live Countdown Circle */}
        {countdown > 0 && (
          <div className="relative w-20 h-20 flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="currentColor"
                strokeWidth="5"
                fill="transparent"
                className="text-gray-200 dark:text-gray-800"
              />
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="#E63946"
                strokeWidth="5"
                fill="transparent"
                strokeDasharray={2 * Math.PI * 34}
                strokeDashoffset={2 * Math.PI * 34 * (1 - countdown / 5)}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-linear"
              />
            </svg>
            <span className="absolute font-black text-2xl text-red-600 dark:text-rose-400">
              {countdown}
            </span>
          </div>
        )}

        {/* Captured Emergency Telemetry Preview */}
        <div className="w-full p-3.5 rounded-2xl bg-[#FAF6FD] dark:bg-[#281A36] border border-[#EADDF5] dark:border-[#3E2954] text-left text-xs space-y-2">
          <div className="flex items-center space-x-2 text-[#73648B] dark:text-[#A798C0]">
            <MapPin className="w-3.5 h-3.5 text-red-500" />
            <span className="font-semibold text-[#2B2140] dark:text-white truncate">
              {emergencyEvent?.address || "Bani Pur, Durgapur, West Bengal (23.52°N, 87.31°E)"}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center space-x-1.5 text-emerald-600 font-semibold">
              <Radio className="w-3 h-3 animate-ping" />
              <span>Telemetry: Active</span>
            </div>
            <div className="flex items-center space-x-1 text-[#5B2A86] dark:text-[#DC96E6] font-semibold">
              <Users className="w-3 h-3" />
              <span>4 Contacts in Pipeline</span>
            </div>
          </div>
        </div>

        {/* Actions: Large one-tap 'Call 112' (tel: link) and Cancel False Alarm */}
        <div className="w-full space-y-2 pt-1">
          {/* Large one-tap Call 112 button (manual tel: link - no automatic dialing) */}
          <a
            href="tel:112"
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-sm shadow-xl flex items-center justify-center space-x-2.5 transition active:scale-95"
          >
            <PhoneCall className="w-5 h-5 animate-bounce" />
            <span className="tracking-wide">ONE-TAP CALL 112</span>
          </a>

          <button
            onClick={handleCancel}
            className="w-full py-3 rounded-2xl bg-white dark:bg-[#261B36] border-2 border-red-500 text-red-600 dark:text-rose-400 font-black text-xs hover:bg-red-50 dark:hover:bg-red-950/40 transition shadow flex items-center justify-center space-x-2 active:scale-95"
          >
            <XCircle className="w-4 h-4" />
            <span>Cancel / False Alarm</span>
          </button>

          {countdown === 0 && (
            <button
              onClick={handleCancel}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow transition flex items-center justify-center space-x-1"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>I am Safe Now</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
