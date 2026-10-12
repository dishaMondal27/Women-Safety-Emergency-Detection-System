"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Mic,
  Bluetooth,
  Volume2,
  Activity,
  Layers,
  Lock,
  Vibrate,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  XCircle,
  Play,
} from "lucide-react";
import {
  getPlatform,
  nativeBle,
  nativeHaptics,
  DOCUMENTED_HAPTIC_PATTERNS,
} from "@/lib/native";

interface TriggerAvailabilityScreenProps {
  onClose?: () => void;
  onOpenBlePairing?: () => void;
  onOpenPhoneSosGuide?: () => void;
  onOpenWidgetModal?: () => void;
  protectionMode: boolean;
}

export function TriggerAvailabilityScreen({
  onClose,
  onOpenBlePairing,
  onOpenPhoneSosGuide,
  onOpenWidgetModal,
  protectionMode,
}: TriggerAvailabilityScreenProps) {
  const [platform, setPlatform] = useState<"android" | "ios" | "web">("web");
  const [hasBlePaired, setHasBlePaired] = useState(false);
  const [volumeTriggerEnabled, setVolumeTriggerEnabled] = useState(false);
  const [shakeTriggerEnabled, setShakeTriggerEnabled] = useState(false);
  const [testedHaptic, setTestedHaptic] = useState<string | null>(null);

  useEffect(() => {
    setPlatform(getPlatform());
    nativeBle.getPairedDevice().then((dev) => setHasBlePaired(!!dev));
    if (typeof window !== "undefined") {
      setVolumeTriggerEnabled(localStorage.getItem("saathsure_trigger_volume") === "true");
      setShakeTriggerEnabled(localStorage.getItem("saathsure_trigger_shake") === "true");
    }
  }, []);

  const handleTestHaptic = async (key: keyof typeof DOCUMENTED_HAPTIC_PATTERNS) => {
    setTestedHaptic(key);
    await nativeHaptics.playPattern(key);
    setTimeout(() => setTestedHaptic(null), 1200);
  };

  // Triggers evaluation
  // 1. Hold Button: Green (Always available in app)
  // 2. Voice SOS: Green if app open/protection mode on, Amber otherwise
  // 3. BLE Button: Green if paired & protection mode, Amber if paired but protection off, Grey if unpaired
  // 4. Volume Buttons (Android only): Grey on iOS, Amber if disabled, Green if enabled & (app open / protection mode)
  // 5. 5-Shake (Android only): Grey on iOS, Amber if disabled, Green if enabled
  // 6. Quick Settings Widget/Tile: Green on Android, Amber/Grey on iOS
  // 7. Duress PIN: Green (Configured & active)

  const triggers = [
    {
      id: "hold",
      name: "Hold Button (3 Seconds)",
      icon: <ShieldAlert className="w-5 h-5 text-rose-600" />,
      status: "green" as const,
      statusLabel: "Active & Ready",
      condition: "Works whenever app is open. Triggers SOS with 5s cancel window.",
      platformBadge: "Universal",
    },
    {
      id: "voice",
      name: "Voice SOS ('Bachao' / 'Help')",
      icon: <Mic className="w-5 h-5 text-purple-600" />,
      status: (protectionMode ? "green" : "amber") as "green" | "amber",
      statusLabel: protectionMode ? "Armed in Background" : "App Open Only",
      condition: protectionMode
        ? "Protection Mode is ON: Microphone service active in background."
        : "Requires app open on screen OR turn ON Protection Mode for background listening.",
      platformBadge: "Universal",
    },
    {
      id: "ble",
      name: "BLE Panic Button (Hardware Tag)",
      icon: <Bluetooth className="w-5 h-5 text-blue-600" />,
      status: !hasBlePaired ? ("grey" as const) : protectionMode ? ("green" as const) : ("amber" as const),
      statusLabel: !hasBlePaired
        ? "Not Paired"
        : protectionMode
        ? "Auto-Connected"
        : "Turn On Protection Mode",
      condition: !hasBlePaired
        ? "Pair a generic BLE button under Settings > Safety Toolkit."
        : protectionMode
        ? "Connected via BLE foreground service. Single press triggers SOS."
        : "Paired, but requires Protection Mode to auto-reconnect in background.",
      platformBadge: "iOS & Android",
      actionText: !hasBlePaired ? "Pair Button" : "Manage",
      onAction: onOpenBlePairing,
    },
    {
      id: "volume",
      name: "Rapid Volume Pattern (3x Clicks)",
      icon: <Volume2 className="w-5 h-5 text-amber-600" />,
      status:
        platform === "ios"
          ? ("grey" as const)
          : volumeTriggerEnabled
          ? ("green" as const)
          : ("amber" as const),
      statusLabel:
        platform === "ios"
          ? "Unavailable on iOS"
          : volumeTriggerEnabled
          ? "Enabled"
          : "Disabled (Off by default)",
      condition:
        platform === "ios"
          ? "iOS hardware restrictions prevent background key interception. Use iPhone 5x Side Button instead."
          : volumeTriggerEnabled
          ? "Listens for 3 rapid volume presses within 2s while app is open or Protection Mode is on."
          : "Optional trigger. Clearly labeled & off by default to avoid accidental pocket triggers.",
      platformBadge: "Android Only",
    },
    {
      id: "shake",
      name: "5-Shake Violent Motion Pattern",
      icon: <Activity className="w-5 h-5 text-emerald-600" />,
      status:
        platform === "ios"
          ? ("grey" as const)
          : shakeTriggerEnabled
          ? ("green" as const)
          : ("amber" as const),
      statusLabel:
        platform === "ios"
          ? "Unavailable on iOS"
          : shakeTriggerEnabled
          ? "Active"
          : "Disabled (Off by default)",
      condition:
        platform === "ios"
          ? "Motion sensors restricted in iOS background. Use built-in iPhone SOS backup."
          : shakeTriggerEnabled
          ? "Detects 5 vigorous shakes within 3.5s to trigger SOS cancel countdown."
          : "High-sensitivity threshold (22 m/s²). Off by default to avoid false alarms during transit.",
      platformBadge: "Android Only",
    },
    {
      id: "widget",
      name: "Quick Settings Tile & Widget",
      icon: <Layers className="w-5 h-5 text-indigo-600" />,
      status: platform === "ios" ? ("grey" as const) : ("green" as const),
      statusLabel: platform === "ios" ? "Home Screen Only" : "Ready on Android",
      condition:
        platform === "ios"
          ? "Supports iOS Lock Screen Widget. Quick Settings tiles are Android-specific."
          : "Start SOS directly from Notification Shade or Home Screen with 5s cancel window.",
      platformBadge: "Android Tile / iOS Widget",
      actionText: "Preview",
      onAction: onOpenWidgetModal,
    },
    {
      id: "duress",
      name: "Duress PIN (Coercion Escape)",
      icon: <Lock className="w-5 h-5 text-red-600" />,
      status: "green" as const,
      statusLabel: "Armed & Silent",
      condition:
        "Entering alternate PIN unlocks app normally while silently alerting Tier-1 with zero UI cues.",
      platformBadge: "Universal",
    },
  ];

  return (
    <div className="space-y-5 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#5B2A86] dark:text-[#EADDF5]">
            Trigger Availability &amp; Readiness
          </h2>
          <p className="text-xs text-[#73648B] dark:text-[#A798C0]">
            Hardware, peripheral, and sensor trigger status for your device
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#2D1B42] text-gray-500 hover:text-gray-900 dark:hover:text-white flex items-center justify-center font-bold text-sm"
          >
            ✕
          </button>
        )}
      </div>

      {/* Device summary pill */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <Smartphone className="w-4 h-4 text-[#5B2A86] dark:text-[#DC96E6]" />
          <div>
            <span className="text-xs font-bold text-[#2B2140] dark:text-white block">
              Device OS: {platform.toUpperCase()}
            </span>
            <span className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
              Protection Mode:{" "}
              <strong className={protectionMode ? "text-emerald-600" : "text-amber-600"}>
                {protectionMode ? "ACTIVE (Foreground Service)" : "IDLE (App Only)"}
              </strong>
            </span>
          </div>
        </div>
        {onOpenPhoneSosGuide && (
          <button
            onClick={onOpenPhoneSosGuide}
            className="py-1.5 px-3 rounded-xl bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 text-[#5B2A86] dark:text-[#DC96E6] text-[11px] font-bold border border-[#EADDF5] dark:border-[#38264F]"
          >
            Phone SOS Guide
          </button>
        )}
      </div>

      {/* Triggers List */}
      <div className="space-y-3">
        {triggers.map((item) => {
          const isGreen = item.status === "green";
          const isAmber = item.status === "amber";
          const isGrey = item.status === "grey";

          return (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border transition bg-white dark:bg-[#261B36] ${
                isGreen
                  ? "border-[#EADDF5] dark:border-[#38264F] shadow-sm"
                  : isAmber
                  ? "border-amber-200 dark:border-amber-900/50"
                  : "border-gray-200 dark:border-gray-800 opacity-80"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-3 pr-2">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF6FD] dark:bg-[#1E122B] flex items-center justify-center flex-shrink-0 mt-0.5">
                    {item.icon}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="text-xs font-bold text-[#2B2140] dark:text-white">
                        {item.name}
                      </h4>
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                        {item.platformBadge}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#73648B] dark:text-[#A798C0] mt-1 leading-snug">
                      {item.condition}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end space-y-1.5 flex-shrink-0">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center space-x-1 ${
                      isGreen
                        ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300"
                        : isAmber
                        ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isGreen ? "bg-emerald-500" : isAmber ? "bg-amber-500" : "bg-gray-400"
                      }`}
                    />
                    <span>{item.statusLabel}</span>
                  </span>

                  {item.actionText && item.onAction && (
                    <button
                      onClick={item.onAction}
                      className="text-[10px] font-bold text-[#5B2A86] dark:text-[#DC96E6] hover:underline"
                    >
                      {item.actionText} &rarr;
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Accessible Documented Haptics Reference Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Vibrate className="w-4 h-4 text-[#5B2A86] dark:text-[#DC96E6]" />
            <h3 className="text-xs font-bold text-[#2B2140] dark:text-white">
              Accessible Haptics (Deaf &amp; Hard-of-Hearing)
            </h3>
          </div>
          <span className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
            Distinct tactile waveforms
          </span>
        </div>

        <p className="text-[11px] text-[#73648B] dark:text-[#A798C0] leading-relaxed">
          Tactile confirmation patterns designed for discrete pocket recognition and deaf safety:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {Object.entries(DOCUMENTED_HAPTIC_PATTERNS).map(([key, doc]) => (
            <div
              key={key}
              className="p-3 rounded-xl bg-[#FAF6FD] dark:bg-[#1D142A] border border-[#EADDF5] dark:border-[#38264F] flex items-center justify-between"
            >
              <div className="pr-2">
                <span className="text-xs font-bold text-[#2B2140] dark:text-white block">
                  {doc.name}
                </span>
                <span className="text-[10px] text-[#73648B] dark:text-[#A798C0] block mt-0.5">
                  {doc.accessibilityDesc}
                </span>
                <span className="text-[9px] font-mono text-[#5B2A86] dark:text-[#DC96E6]">
                  Pattern: [{doc.pattern.join(", ")}] ms
                </span>
              </div>
              <button
                onClick={() => handleTestHaptic(key as any)}
                className={`p-2 rounded-lg font-bold text-[10px] flex items-center space-x-1 flex-shrink-0 transition ${
                  testedHaptic === key
                    ? "bg-purple-700 text-white"
                    : "bg-white dark:bg-[#2A1D3B] text-[#5B2A86] dark:text-[#DC96E6] border border-[#EADDF5] dark:border-[#3A2254]"
                }`}
              >
                <Play className="w-3 h-3" />
                <span>Test</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
