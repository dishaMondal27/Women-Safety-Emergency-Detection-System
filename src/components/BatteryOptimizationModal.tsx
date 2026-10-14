"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  BatteryCharging,
  Smartphone,
  ExternalLink,
  AlertTriangle,
  ChevronRight,
  Info,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { nativeDevice, nativeLocation, isNative } from "@/lib/native";

interface BatteryOptimizationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BatteryOptimizationModal({ isOpen, onClose }: BatteryOptimizationModalProps) {
  const [deviceInfo, setDeviceInfo] = useState<{ model: string; manufacturer: string }>({
    model: "Device",
    manufacturer: "Generic",
  });

  useEffect(() => {
    nativeDevice.getDeviceInfo().then((info) => {
      setDeviceInfo({ model: info.model, manufacturer: info.manufacturer || "Generic" });
    });
  }, []);

  if (!isOpen) return null;

  const mfg = deviceInfo.manufacturer.toLowerCase();
  const isXiaomi = mfg.includes("xiaomi") || mfg.includes("redmi") || mfg.includes("poco");
  const isOppo = mfg.includes("oppo") || mfg.includes("realme");
  const isVivo = mfg.includes("vivo") || mfg.includes("iqoo");
  const isSamsung = mfg.includes("samsung");

  const handleOpenSettings = async () => {
    await nativeLocation.openSystemSettings();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1E1428] border border-[#EADDF5] dark:border-[#38264F] p-5 shadow-2xl text-[#2B2140] dark:text-white space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-1 border-b border-[#F3EAFB] dark:border-[#2F1F45]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
              <BatteryCharging className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-sm text-[#5B2A86] dark:text-[#EADDF5]">
                Background Protection Setup
              </h3>
              <p className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
                Prevent OEM systems from stopping live tracking
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#73648B] hover:text-black dark:hover:text-white font-bold text-xs"
          >
            ✕
          </button>
        </div>

        {/* Guidance based on OEM */}
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 text-xs space-y-2">
          <div className="flex items-center space-x-1.5 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>OEM Aggressive Battery Killers</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            Android manufacturers often force-kill background security apps when the screen is turned off unless specifically excluded from battery optimization.
          </p>
        </div>

        {/* Manufacturer-Specific Instructions */}
        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-xl bg-[#FAF6FD] dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] space-y-1">
            <span className="font-bold text-[#5B2A86] dark:text-[#DC96E6] block">
              1. Battery Saver Exemption
            </span>
            <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
              Settings → Apps → SaathSure → Battery Usage → Select <strong>&quot;Unrestricted&quot;</strong> or <strong>&quot;No restrictions&quot;</strong>.
            </p>
          </div>

          {(isXiaomi || isOppo || isVivo) && (
            <div className="p-3 rounded-xl bg-[#FAF6FD] dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] space-y-1">
              <span className="font-bold text-[#5B2A86] dark:text-[#DC96E6] block">
                2. Auto-Start Permission ({deviceInfo.manufacturer})
              </span>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Security / App Management → Auto-start permissions → Enable <strong>SaathSure</strong>.
              </p>
            </div>
          )}

          {isSamsung && (
            <div className="p-3 rounded-xl bg-[#FAF6FD] dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] space-y-1">
              <span className="font-bold text-[#5B2A86] dark:text-[#DC96E6] block">
                2. Exclude from Sleeping Apps
              </span>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Settings → Device Care → Battery → Background usage limits → Add SaathSure to <strong>&quot;Never sleeping apps&quot;</strong>.
              </p>
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#FAF6FD] dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] space-y-1">
            <span className="font-bold text-[#5B2A86] dark:text-[#DC96E6] block">
              3. Lock in Recent Apps
            </span>
            <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
              Open App Switcher (Recent Apps) → Tap the SaathSure icon → Tap <strong>&quot;Lock this app&quot;</strong>.
            </p>
          </div>
        </div>

        {/* Action Button */}
        <div className="space-y-2 pt-1">
          <button
            onClick={handleOpenSettings}
            className="w-full py-3 rounded-2xl bg-[#5B2A86] hover:bg-[#431C64] text-white font-bold text-xs shadow-md transition flex items-center justify-center space-x-1.5"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Open System App Settings</span>
            <ExternalLink className="w-3 h-3 ml-1" />
          </button>
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-2xl bg-transparent text-[#73648B] dark:text-[#A798C0] font-bold text-xs hover:bg-[#F3EAFB] transition"
          >
            I&apos;ve Completed Setup
          </button>
        </div>
      </div>
    </div>
  );
}
