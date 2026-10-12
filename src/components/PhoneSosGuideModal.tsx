"use client";

import React, { useState } from "react";
import {
  Smartphone,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  ChevronRight,
  ArrowRight,
  Power,
  Sliders,
  Volume2,
  AlertTriangle,
} from "lucide-react";
import { getPlatform } from "@/lib/native";

interface PhoneSosGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PhoneSosGuideModal({ isOpen, onClose }: PhoneSosGuideModalProps) {
  const [platformTab, setPlatformTab] = useState<"android" | "ios">(
    getPlatform() === "ios" ? "ios" : "android"
  );
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const androidSteps = [
    {
      id: "a-1",
      title: "1. Open Android Settings",
      desc: "Go to device Settings > Safety & emergency (or Advanced features on Samsung).",
      icon: <Sliders className="w-4 h-4 text-purple-600" />,
    },
    {
      id: "a-2",
      title: "2. Enable 'Emergency SOS'",
      desc: "Turn on the toggle for Emergency SOS. Most phones configure this to trigger when you rapidly press the Power button 5 times.",
      icon: <Power className="w-4 h-4 text-rose-600" />,
    },
    {
      id: "a-3",
      title: "3. Configure Emergency Actions",
      desc: "Turn on: 'Send info to emergency contacts', 'Share real-time location', and set emergency call service (112 in India).",
      icon: <ShieldAlert className="w-4 h-4 text-emerald-600" />,
    },
    {
      id: "a-4",
      title: "4. Test the Muscle Memory (Without Dialing)",
      desc: "Practice reaching into your bag or pocket and quickly clicking the power button 5 times in rhythm.",
      icon: <CheckCircle2 className="w-4 h-4 text-blue-600" />,
    },
  ];

  const iosSteps = [
    {
      id: "i-1",
      title: "1. Open iPhone Settings",
      desc: "Navigate to Settings > Emergency SOS on your iPhone.",
      icon: <Sliders className="w-4 h-4 text-purple-600" />,
    },
    {
      id: "i-2",
      title: "2. Turn on 'Call with 5 Button Presses'",
      desc: "Toggle on 'Call with 5 Button Presses' (rapidly click the Side button 5 times). Also enable 'Call with Hold' (holding side + volume).",
      icon: <Power className="w-4 h-4 text-rose-600" />,
    },
    {
      id: "i-3",
      title: "3. Enable 'Call Quietly'",
      desc: "Turn on 'Call Quietly' so warning alarms, flashes, and countdown beeps are silenced during dangerous situations.",
      icon: <Volume2 className="w-4 h-4 text-amber-600" />,
    },
    {
      id: "i-4",
      title: "4. Add SaathSure Guardians to Apple Health",
      desc: "In Settings > Health > Medical ID, ensure your Tier-1 emergency contacts are listed so iOS sends your coordinates even if locked.",
      icon: <ShieldAlert className="w-4 h-4 text-emerald-600" />,
    },
  ];

  const currentSteps = platformTab === "android" ? androidSteps : iosSteps;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-[#20152D] rounded-3xl border border-[#EADDF5] dark:border-[#3A2254] shadow-2xl p-6 text-[#2B2140] dark:text-[#EADDF5] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#5B2A86] dark:text-[#EADDF5]">
                Phone SOS Backup Guide
              </h3>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Built-in hardware emergency trigger
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#2D1B42] text-gray-500 hover:text-gray-900 dark:hover:text-white flex items-center justify-center font-bold text-sm"
          >
            ✕
          </button>
        </div>

        {/* Essential Note Banner */}
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start space-x-3">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <strong>Ultimate Fallback:</strong> Your phone has a built-in hardware emergency shortcut that works even when SaathSure is completely closed, killed by the OS, or the screen is turned off.
          </p>
        </div>

        {/* Platform Switcher Tabs */}
        <div className="flex p-1 bg-[#FAF6FD] dark:bg-[#1E122B] rounded-2xl border border-[#EADDF5] dark:border-[#38264F]">
          <button
            onClick={() => setPlatformTab("android")}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              platformTab === "android"
                ? "bg-[#5B2A86] text-white shadow-sm"
                : "text-[#73648B] dark:text-[#A798C0] hover:text-[#5B2A86]"
            }`}
          >
            <span>Android (5x Power Button)</span>
          </button>
          <button
            onClick={() => setPlatformTab("ios")}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              platformTab === "ios"
                ? "bg-[#5B2A86] text-white shadow-sm"
                : "text-[#73648B] dark:text-[#A798C0] hover:text-[#5B2A86]"
            }`}
          >
            <span>iPhone (5x Side Button)</span>
          </button>
        </div>

        {/* Step-by-Step Instructions */}
        <div className="space-y-3">
          {currentSteps.map((step) => {
            const isDone = checkedSteps[step.id];
            return (
              <div
                key={step.id}
                onClick={() => toggleStep(step.id)}
                className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-start space-x-3 ${
                  isDone
                    ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800"
                    : "bg-white dark:bg-[#261B36] border-[#EADDF5] dark:border-[#38264F] hover:border-[#B15CBE]"
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                  {step.icon}
                </div>
                <div className="flex-1 min-w-0 pr-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[#2B2140] dark:text-white">
                      {step.title}
                    </h4>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                        isDone
                          ? "bg-emerald-600 border-emerald-600 text-white font-bold"
                          : "border-gray-400"
                      }`}
                    >
                      {isDone ? "✓" : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#73648B] dark:text-[#A798C0] mt-1 leading-snug">
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick Launch OS Settings Link */}
        <div className="p-3 rounded-2xl bg-[#FAF6FD] dark:bg-[#1E122B] border border-[#EADDF5] dark:border-[#38264F] flex items-center justify-between">
          <div className="text-xs">
            <span className="font-bold text-[#2B2140] dark:text-white block">
              Device Settings Shortcut
            </span>
            <span className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
              Open native emergency settings page
            </span>
          </div>
          <button
            onClick={() => {
              alert(
                platformTab === "android"
                  ? "Opening Android Settings > Safety & emergency..."
                  : "Opening iOS Settings > Emergency SOS..."
              );
            }}
            className="py-1.5 px-3 rounded-xl bg-[#5B2A86] hover:bg-[#431C64] text-white font-bold text-[11px] flex items-center space-x-1"
          >
            <span>Open Settings</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>

        <div className="pt-2 border-t border-[#EADDF5] dark:border-[#38264F] flex justify-end">
          <button
            onClick={onClose}
            className="py-2.5 px-6 rounded-xl bg-[#5B2A86] text-white font-bold text-xs hover:bg-[#431C64] transition"
          >
            I&apos;ve Enabled It
          </button>
        </div>
      </div>
    </div>
  );
}
