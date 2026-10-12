"use client";

import React, { useState } from "react";
import {
  Layers,
  ShieldAlert,
  Smartphone,
  CheckCircle2,
  ExternalLink,
  Zap,
  Info,
} from "lucide-react";
import { useHoldToConfirm } from "@/hooks/useHoldToConfirm";

interface AndroidWidgetSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerSos: (triggerType: string) => void;
}

export function AndroidWidgetSimulatorModal({
  isOpen,
  onClose,
  onTriggerSos,
}: AndroidWidgetSimulatorModalProps) {
  const [activeTab, setActiveTab] = useState<"tile" | "widget">("tile");
  const [tileHoldConfirmed, setTileHoldConfirmed] = useState(false);

  const { isHolding, progress, remainingSeconds, handlers } = useHoldToConfirm({
    holdTimeMs: 2500,
    onConfirm: () => {
      setTileHoldConfirmed(true);
      setTimeout(() => {
        onClose();
        onTriggerSos(
          activeTab === "tile" ? "ANDROID_QUICK_SETTINGS_TILE" : "ANDROID_HOME_SCREEN_WIDGET"
        );
      }, 500);
    },
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-[#20152D] rounded-3xl border border-[#EADDF5] dark:border-[#3A2254] shadow-2xl p-6 text-[#2B2140] dark:text-[#EADDF5] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#5B2A86] dark:text-[#EADDF5]">
                Android Tile &amp; Widget
              </h3>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Quick Settings &amp; Home Screen SOS Shortcut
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

        {/* Tab switch */}
        <div className="flex p-1 bg-[#FAF6FD] dark:bg-[#1E122B] rounded-2xl border border-[#EADDF5] dark:border-[#38264F]">
          <button
            onClick={() => setActiveTab("tile")}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === "tile"
                ? "bg-[#5B2A86] text-white shadow-sm"
                : "text-[#73648B] dark:text-[#A798C0]"
            }`}
          >
            Quick Settings Tile
          </button>
          <button
            onClick={() => setActiveTab("widget")}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === "widget"
                ? "bg-[#5B2A86] text-white shadow-sm"
                : "text-[#73648B] dark:text-[#A798C0]"
            }`}
          >
            Home-Screen Widget (2x2)
          </button>
        </div>

        {/* Interactive Device Screen Simulator */}
        <div className="p-4 rounded-3xl bg-[#121217] text-white border border-gray-800 shadow-inner space-y-4">
          <div className="flex items-center justify-between text-[11px] text-gray-400 border-b border-gray-800/80 pb-2">
            <span>9:41</span>
            <span className="font-mono text-[10px]">Android System UI</span>
            <span>LTE • 94%</span>
          </div>

          {activeTab === "tile" ? (
            <div className="space-y-3">
              <p className="text-[11px] text-gray-400">
                Swipe down Notification Shade &gt; Press &amp; hold the SaathSure Emergency Tile:
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-gray-800/60 border border-gray-700/50 flex items-center space-x-2 text-gray-400 text-xs">
                  <span>📶 Mobile Data</span>
                </div>
                <div className="p-3 rounded-2xl bg-gray-800/60 border border-gray-700/50 flex items-center space-x-2 text-gray-400 text-xs">
                  <span>🔆 Flashlight</span>
                </div>

                {/* SaathSure SOS Tile */}
                <div
                  {...handlers}
                  className={`col-span-2 p-4 rounded-2xl border transition cursor-pointer select-none flex items-center justify-between relative overflow-hidden ${
                    isHolding
                      ? "bg-rose-950/80 border-rose-500 scale-[0.98]"
                      : "bg-[#251336] border-purple-500/60 hover:border-purple-400"
                  }`}
                >
                  {/* Progress background fill */}
                  <div
                    className="absolute inset-0 bg-rose-600/30 transition-all duration-75"
                    style={{ width: `${progress}%` }}
                  />

                  <div className="relative z-10 flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold shadow-lg">
                      <ShieldAlert className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">SaathSure SOS</h4>
                      <p className="text-[10px] text-rose-300">
                        {isHolding
                          ? `Hold tight... ${remainingSeconds}s`
                          : "Hold to Confirm SOS"}
                      </p>
                    </div>
                  </div>

                  <span className="relative z-10 text-[10px] font-mono px-2 py-1 rounded bg-black/40 text-purple-200">
                    {tileHoldConfirmed ? "CONFIRMED" : `${Math.round(progress)}%`}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] text-gray-400">
                Homescreen 2x2 Emergency Widget with one-touch hold-to-confirm:
              </p>
              <div className="flex justify-center py-2">
                <div
                  {...handlers}
                  className={`w-44 h-44 rounded-3xl border p-4 flex flex-col items-center justify-between select-none cursor-pointer transition relative overflow-hidden shadow-2xl ${
                    isHolding
                      ? "bg-rose-950 border-rose-500 scale-95"
                      : "bg-gradient-to-br from-[#2D163F] to-[#170C21] border-[#5B2A86]"
                  }`}
                >
                  <div
                    className="absolute inset-0 bg-rose-600/30 transition-all duration-75"
                    style={{ height: `${progress}%`, top: "auto", bottom: 0 }}
                  />

                  <div className="relative z-10 w-full flex items-center justify-between text-[10px] text-purple-300">
                    <span>SaathSure</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>

                  <div className="relative z-10 w-16 h-16 rounded-full bg-rose-600 flex items-center justify-center text-white shadow-xl shadow-rose-900/60">
                    <ShieldAlert className="w-9 h-9" />
                  </div>

                  <div className="relative z-10 text-center">
                    <span className="text-xs font-bold block text-white">
                      {isHolding ? `${remainingSeconds}s HOLD` : "PRESS & HOLD"}
                    </span>
                    <span className="text-[9px] text-purple-200 block">5s Cancel Window</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Integration Explanation */}
        <div className="p-3.5 rounded-2xl bg-[#FAF6FD] dark:bg-[#1E122B] border border-[#EADDF5] dark:border-[#38264F] flex items-start space-x-3">
          <Info className="w-4 h-4 text-[#5B2A86] dark:text-[#DC96E6] flex-shrink-0 mt-0.5" />
          <div className="text-xs text-[#73648B] dark:text-[#A798C0] leading-relaxed">
            Both the Quick Settings tile and Home Screen widget use Android Intent filters to launch
            the same hold-to-confirm logic, triggering GPS capture, Tier-1 SMS composition, and the
            5-second cancel grace window.
          </div>
        </div>

        <div className="pt-2 border-t border-[#EADDF5] dark:border-[#38264F] flex justify-end">
          <button
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-[#5B2A86] text-white font-bold text-xs"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}
