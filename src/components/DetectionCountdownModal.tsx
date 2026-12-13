"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  ShieldAlert,
  Volume2,
  CheckCircle2,
  AlertTriangle,
  HeartPulse,
  Activity,
  MapPin,
  Clock,
} from "lucide-react";
import { nativeAlarm, nativeHaptics } from "@/lib/native";

interface DetectionCountdownModalProps {
  isOpen: boolean;
  ruleType: "detected-fall" | "inactivity" | "location-jump" | "route-deviation";
  reason: string;
  onCancel: (dismissedRule: "fall" | "inactivity" | "location-jump" | "route-deviation") => void;
  onConfirmEmergency: () => void;
}

export function DetectionCountdownModal({
  isOpen,
  ruleType,
  reason,
  onCancel,
  onConfirmEmergency,
}: DetectionCountdownModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(30);
  const onConfirmRef = useRef(onConfirmEmergency);
  onConfirmRef.current = onConfirmEmergency;

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(30);
      nativeAlarm.stopLoudAlarm();
      return;
    }

    setSecondsLeft(30);

    // 1. Play loud oscillating alarm buzzer
    nativeAlarm.startLoudAlarm();

    // 2. Play strong pulsating vibration
    nativeHaptics.vibrateSosPattern();
    const vibrationInterval = setInterval(() => {
      nativeHaptics.vibrateSosPattern();
    }, 2000);

    // 3. 30-Second Countdown Timer
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          clearInterval(vibrationInterval);
          nativeAlarm.stopLoudAlarm();
          onConfirmRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      clearInterval(vibrationInterval);
      nativeAlarm.stopLoudAlarm();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const getRuleDetails = () => {
    switch (ruleType) {
      case "detected-fall":
        return {
          title: "Possible Fall Detected",
          icon: <HeartPulse className="w-10 h-10 text-rose-500 animate-pulse" />,
          color: "rose",
        };
      case "inactivity":
        return {
          title: "Unexpected Inactivity",
          icon: <Activity className="w-10 h-10 text-amber-500 animate-pulse" />,
          color: "amber",
        };
      case "location-jump":
        return {
          title: "Unusual Location Jump",
          icon: <MapPin className="w-10 h-10 text-purple-500 animate-pulse" />,
          color: "purple",
        };
      case "route-deviation":
      default:
        return {
          title: "Route Corridor Deviation",
          icon: <AlertTriangle className="w-10 h-10 text-rose-600 animate-pulse" />,
          color: "rose",
        };
    }
  };

  const details = getRuleDetails();

  const handleDismiss = () => {
    nativeAlarm.stopLoudAlarm();
    const ruleKey =
      ruleType === "detected-fall"
        ? "fall"
        : ruleType === "inactivity"
        ? "inactivity"
        : ruleType === "location-jump"
        ? "location-jump"
        : "route-deviation";
    onCancel(ruleKey);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1E1226] border-2 border-red-500 p-6 shadow-2xl text-center space-y-5 text-[#2B2140] dark:text-white">
        {/* Pulsing Alarm Header */}
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="w-20 h-20 rounded-full bg-red-100 dark:bg-rose-950/60 flex items-center justify-center relative">
            <span className="absolute inset-0 rounded-full border-4 border-red-500 animate-ping opacity-75" />
            {details.icon}
          </div>
          <h2 className="text-xl font-black text-red-600 dark:text-red-400">
            {details.title}
          </h2>
          <p className="text-xs text-[#73648B] dark:text-[#A798C0] leading-relaxed max-w-xs">
            {reason}
          </p>
        </div>

        {/* 30-Second Countdown Progress Display */}
        <div className="py-2 space-y-1">
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-red-500 text-white font-mono text-xl font-black shadow-lg shadow-red-500/30 animate-pulse">
            <Volume2 className="w-5 h-5 animate-bounce" />
            <span>00:{secondsLeft.toString().padStart(2, "0")}</span>
          </div>
          <p className="text-[11px] text-red-600 dark:text-red-300 font-bold block pt-1">
            Dispatching full Emergency SOS in {secondsLeft} seconds...
          </p>
        </div>

        {/* Large "I'm Okay" Dismissal Button */}
        <div className="space-y-3 pt-1">
          <button
            onClick={handleDismiss}
            className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-base flex items-center justify-center space-x-2 shadow-xl shadow-emerald-600/30 transition transform"
          >
            <CheckCircle2 className="w-6 h-6" />
            <span>I&apos;m Okay — Cancel Alert</span>
          </button>

          <button
            onClick={() => {
              nativeAlarm.stopLoudAlarm();
              onConfirmEmergency();
            }}
            className="w-full py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:underline"
          >
            Send SOS Immediately
          </button>
        </div>

        <div className="p-2 rounded-xl bg-gray-50 dark:bg-[#281836] border border-gray-200 dark:border-gray-800 text-[10px] text-gray-500 dark:text-gray-400">
          ⚠️ Loud siren & vibration active to verify consciousness. Tap &quot;I&apos;m Okay&quot; to cancel.
        </div>
      </div>
    </div>
  );
}
