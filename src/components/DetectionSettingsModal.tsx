"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldAlert,
  Activity,
  HeartPulse,
  MapPin,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  X,
  Info,
} from "lucide-react";
import {
  DetectionSettings,
  DEFAULT_DETECTION_SETTINGS,
  SETTINGS_STORAGE_KEY,
  DISMISSALS_STORAGE_KEY,
  SensitivityLevel,
} from "@/lib/detection";
import { nativeHaptics } from "@/lib/native";

interface DetectionSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsSaved?: (newSettings: DetectionSettings) => void;
  initialRuleToHighlight?: "fall" | "inactivity" | "location-jump";
}

export function DetectionSettingsModal({
  isOpen,
  onClose,
  onSettingsSaved,
  initialRuleToHighlight,
}: DetectionSettingsModalProps) {
  const [settings, setSettings] = useState<DetectionSettings>(DEFAULT_DETECTION_SETTINGS);
  const [dismissalCount, setDismissalCount] = useState(0);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    try {
      const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (stored) {
        setSettings({ ...DEFAULT_DETECTION_SETTINGS, ...JSON.parse(stored) });
      }

      const dismissalsRaw = localStorage.getItem(DISMISSALS_STORAGE_KEY);
      if (dismissalsRaw) {
        const list = JSON.parse(dismissalsRaw);
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const recent = list.filter((item: any) => item.timestamp >= sevenDaysAgo);
        setDismissalCount(recent.length);
      }
    } catch {}
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      nativeHaptics.notification("success");
      setSavedSuccess(true);
      if (onSettingsSaved) onSettingsSaved(settings);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 700);
    } catch {
      onClose();
    }
  };

  const sensitivityOptions: SensitivityLevel[] = ["low", "medium", "high"];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1E1226] border border-[#EADDF5] dark:border-[#38264F] p-5 shadow-2xl space-y-4 text-[#2B2140] dark:text-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-[#F3EAFB] dark:border-[#2C1C40]">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-[#5B2A86] dark:text-[#EADDF5]">
                Emergency Detection Settings
              </h3>
              <p className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
                Per-rule switches & sensitivity tuning
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-gray-900 dark:hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Suggestion to Lower Sensitivity if >= 2 dismissals in 7 days */}
        {dismissalCount >= 2 && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-2">
            <div className="flex items-center space-x-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Sensitivity Adjustment Suggested</span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              You dismissed <strong>{dismissalCount} alerts in the last 7 days</strong>. To minimize false alarms, we recommend setting rule sensitivity to <strong>Low</strong>.
            </p>
            <button
              onClick={() => {
                setSettings((prev) => ({
                  ...prev,
                  fallSensitivity: "low",
                  inactivitySensitivity: "low",
                  locationJumpSensitivity: "low",
                }));
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] shadow-sm transition"
            >
              Apply Low Sensitivity to All
            </button>
          </div>
        )}

        {/* Mandatory Best-Effort Disclaimer Note */}
        <div className="p-3 rounded-2xl bg-[#FAF6FD] dark:bg-[#251836] border border-[#EADDF5] dark:border-[#38264F] flex items-start space-x-2.5 text-[11px] text-[#73648B] dark:text-[#A798C0] leading-relaxed">
          <Info className="w-4 h-4 text-[#5B2A86] dark:text-[#DC96E6] flex-shrink-0 mt-0.5" />
          <span>
            <strong>Important Notice:</strong> Automated emergency detection is provided on a <em>best-effort basis</em> and is <strong>not a guarantee</strong>. Sensor noise, device state, battery optimization, or placement may affect performance. In an immediate threat, always press the manual SOS button or call emergency services (112).
          </span>
        </div>

        {/* Rule 1: Possible Fall */}
        <div
          className={`p-3.5 rounded-2xl border transition ${
            initialRuleToHighlight === "fall"
              ? "border-rose-500 bg-rose-50/50 dark:bg-rose-950/20"
              : "border-[#EADDF5] dark:border-[#34244B] bg-[#FAF6FD]/60 dark:bg-[#1E1428]"
          } space-y-2.5`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <HeartPulse className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-[#2B2140] dark:text-white">
                  1. Possible Fall Detection
                </h4>
                <p className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
                  High impact spike followed by stillness
                </p>
              </div>
            </div>
            {/* Toggle Switch */}
            <button
              onClick={() =>
                setSettings((s) => ({ ...s, fallDetectionEnabled: !s.fallDetectionEnabled }))
              }
              className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                settings.fallDetectionEnabled ? "bg-rose-500" : "bg-gray-300 dark:bg-gray-700"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                  settings.fallDetectionEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {settings.fallDetectionEnabled && (
            <div className="pt-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#73648B] dark:text-[#A798C0]">
                Sensitivity:
              </span>
              <div className="flex items-center space-x-1.5 bg-white dark:bg-[#181122] p-1 rounded-xl border border-[#EADDF5] dark:border-[#38264F]">
                {sensitivityOptions.map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setSettings((s) => ({ ...s, fallSensitivity: lvl }))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize transition ${
                      settings.fallSensitivity === lvl
                        ? "bg-rose-500 text-white shadow-sm"
                        : "text-[#73648B] hover:text-[#2B2140] dark:hover:text-white"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rule 2: Unexpected Inactivity */}
        <div
          className={`p-3.5 rounded-2xl border transition ${
            initialRuleToHighlight === "inactivity"
              ? "border-amber-500 bg-amber-50/50 dark:bg-amber-950/20"
              : "border-[#EADDF5] dark:border-[#34244B] bg-[#FAF6FD]/60 dark:bg-[#1E1428]"
          } space-y-2.5`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-[#2B2140] dark:text-white">
                  2. Unexpected Inactivity
                </h4>
                <p className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
                  No movement or location change during session
                </p>
              </div>
            </div>
            {/* Toggle Switch */}
            <button
              onClick={() =>
                setSettings((s) => ({ ...s, inactivityEnabled: !s.inactivityEnabled }))
              }
              className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                settings.inactivityEnabled ? "bg-amber-500" : "bg-gray-300 dark:bg-gray-700"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                  settings.inactivityEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {settings.inactivityEnabled && (
            <div className="pt-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#73648B] dark:text-[#A798C0]">
                Threshold:
              </span>
              <div className="flex items-center space-x-1.5 bg-white dark:bg-[#181122] p-1 rounded-xl border border-[#EADDF5] dark:border-[#38264F]">
                {sensitivityOptions.map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setSettings((s) => ({ ...s, inactivitySensitivity: lvl }))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize transition ${
                      settings.inactivitySensitivity === lvl
                        ? "bg-amber-500 text-white shadow-sm"
                        : "text-[#73648B] hover:text-[#2B2140] dark:hover:text-white"
                    }`}
                  >
                    {lvl === "low" ? "30m (Low)" : lvl === "medium" ? "15m (Med)" : "8m (High)"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rule 3: Unusual Location Jump */}
        <div
          className={`p-3.5 rounded-2xl border transition ${
            initialRuleToHighlight === "location-jump"
              ? "border-purple-500 bg-purple-50/50 dark:bg-purple-950/20"
              : "border-[#EADDF5] dark:border-[#34244B] bg-[#FAF6FD]/60 dark:bg-[#1E1428]"
          } space-y-2.5`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-xs text-[#2B2140] dark:text-white">
                  3. Unusual Location Jump
                </h4>
                <p className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
                  GPS coordinate distance exceeds plausible speed
                </p>
              </div>
            </div>
            {/* Toggle Switch */}
            <button
              onClick={() =>
                setSettings((s) => ({ ...s, locationJumpEnabled: !s.locationJumpEnabled }))
              }
              className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                settings.locationJumpEnabled ? "bg-[#5B2A86]" : "bg-gray-300 dark:bg-gray-700"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                  settings.locationJumpEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {settings.locationJumpEnabled && (
            <div className="pt-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#73648B] dark:text-[#A798C0]">
                Speed Gate:
              </span>
              <div className="flex items-center space-x-1.5 bg-white dark:bg-[#181122] p-1 rounded-xl border border-[#EADDF5] dark:border-[#38264F]">
                {sensitivityOptions.map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setSettings((s) => ({ ...s, locationJumpSensitivity: lvl }))}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize transition ${
                      settings.locationJumpSensitivity === lvl
                        ? "bg-[#5B2A86] text-white shadow-sm"
                        : "text-[#73648B] hover:text-[#2B2140] dark:hover:text-white"
                    }`}
                  >
                    {lvl === "low" ? "180 km/h" : lvl === "medium" ? "140 km/h" : "100 km/h"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Daily Escalation Limit */}
        <div className="p-3.5 rounded-2xl bg-[#FAF6FD]/80 dark:bg-[#1E1428] border border-[#EADDF5] dark:border-[#34244B] flex items-center justify-between">
          <div>
            <h4 className="font-bold text-xs text-[#2B2140] dark:text-white">
              Daily Auto-Escalation Quota
            </h4>
            <p className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
              Limits false escalations sent to emergency contacts per day
            </p>
          </div>
          <select
            value={settings.maxAutoEscalationsPerDay}
            onChange={(e) =>
              setSettings((s) => ({ ...s, maxAutoEscalationsPerDay: Number(e.target.value) }))
            }
            className="px-2.5 py-1 rounded-xl bg-white dark:bg-[#181122] border border-[#EADDF5] dark:border-[#38264F] text-xs font-bold"
          >
            <option value={1}>1 / day</option>
            <option value={2}>2 / day</option>
            <option value={3}>3 / day</option>
            <option value={5}>5 / day</option>
          </select>
        </div>

        {/* Footer Actions */}
        <div className="pt-2 flex space-x-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-bold text-xs transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-3 rounded-2xl bg-[#5B2A86] hover:bg-[#431C64] text-white font-bold text-xs shadow-md flex items-center justify-center space-x-1.5 transition"
          >
            {savedSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Saved!</span>
              </>
            ) : (
              <span>Save Preferences</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
