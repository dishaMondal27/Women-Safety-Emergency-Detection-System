"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  MapPin,
  Compass,
  Mic,
  Heart,
  Users,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Undo2,
  Lock,
} from "lucide-react";

export interface GranularConsentSettings {
  location: boolean;
  backgroundLocation: boolean;
  audioRecording: boolean;
  medicalData: boolean;
  contactSharing: boolean;
}

export const DEFAULT_CONSENTS: GranularConsentSettings = {
  location: true,
  backgroundLocation: true,
  audioRecording: true,
  medicalData: true,
  contactSharing: true,
};

interface GranularConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (consents: GranularConsentSettings) => void;
}

export function GranularConsentModal({ isOpen, onClose, onSaved }: GranularConsentModalProps) {
  const [consents, setConsents] = useState<GranularConsentSettings>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("saathsure_granular_consents");
      return saved ? JSON.parse(saved) : DEFAULT_CONSENTS;
    }
    return DEFAULT_CONSENTS;
  });

  const [savedNotice, setSavedNotice] = useState(false);

  if (!isOpen) return null;

  const toggleConsent = (key: keyof GranularConsentSettings) => {
    const updated = { ...consents, [key]: !consents[key] };
    setConsents(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("saathsure_granular_consents", JSON.stringify(updated));
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
    if (onSaved) onSaved(updated);
  };

  const consentItems: Array<{
    key: keyof GranularConsentSettings;
    title: string;
    desc: string;
    icon: React.ReactNode;
    color: string;
    impactIfDisabled: string;
  }> = [
    {
      key: "location",
      title: "Active GPS Location",
      desc: "Captures your precise coordinates when an SOS alert or Safety Check-In is initiated.",
      icon: <MapPin className="w-5 h-5 text-purple-600" />,
      color: "bg-purple-50 dark:bg-purple-950/40",
      impactIfDisabled: "Emergency SMS and share links cannot include your live map location.",
    },
    {
      key: "backgroundLocation",
      title: "Background Location (Protection Mode)",
      desc: "Keeps tracking your coordinates when your screen is locked or app is in background.",
      icon: <Compass className="w-5 h-5 text-blue-600" />,
      color: "bg-blue-50 dark:bg-blue-950/40",
      impactIfDisabled: "Protection Mode, Trip Mode drift alerts, and Inactivity rules will stop when screen locks.",
    },
    {
      key: "audioRecording",
      title: "Audio Evidence Recording",
      desc: "Records 10-second encrypted audio snippets upon SOS trigger to cloud evidence vault.",
      icon: <Mic className="w-5 h-5 text-rose-600" />,
      color: "bg-rose-50 dark:bg-rose-950/40",
      impactIfDisabled: "No audio evidence will be saved during emergency dispatch.",
    },
    {
      key: "medicalData",
      title: "Emergency Medical ID",
      desc: "Encodes blood type, allergies, and emergency medical notes into short-lived QR codes.",
      icon: <Heart className="w-5 h-5 text-pink-600" />,
      color: "bg-pink-50 dark:bg-pink-950/40",
      impactIfDisabled: "Responders and emergency paramedics cannot scan your medical emergency profile.",
    },
    {
      key: "contactSharing",
      title: "Contact Emergency Broadcasting",
      desc: "Sends real-time SMS alerts and automated phone escalations to your designated Tier-1 contacts.",
      icon: <Users className="w-5 h-5 text-emerald-600" />,
      color: "bg-emerald-50 dark:bg-emerald-950/40",
      impactIfDisabled: "SaathSure will only alert locally on your phone without messaging your safety circle.",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-[#20152D] rounded-3xl border border-[#EADDF5] dark:border-[#3A2254] shadow-2xl p-6 text-[#2B2140] dark:text-[#EADDF5] space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-[#5B2A86] dark:text-[#DC96E6] flex items-center justify-center font-bold">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#5B2A86] dark:text-[#EADDF5]">
                Granular Privacy &amp; Consent
              </h3>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Withdraw or grant individual data permissions at any time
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

        {savedNotice && (
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-[11px] font-bold flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Consent settings saved and updated instantly!</span>
          </div>
        )}

        <div className="space-y-3">
          {consentItems.map((item) => {
            const isEnabled = consents[item.key];
            return (
              <div
                key={item.key}
                className="p-3.5 rounded-2xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] shadow-sm space-y-2"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-2.5 pr-2">
                    <div
                      className={`w-9 h-9 rounded-xl ${item.color} flex items-center justify-center flex-shrink-0 mt-0.5`}
                    >
                      {item.icon}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-[#2B2140] dark:text-white">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-[#73648B] dark:text-[#A798C0] mt-0.5 leading-snug">
                        {item.desc}
                      </p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    onClick={() => toggleConsent(item.key)}
                    className={`w-11 h-6 flex items-center rounded-full p-1 transition duration-300 flex-shrink-0 ${
                      isEnabled ? "bg-[#5B2A86]" : "bg-gray-300 dark:bg-gray-700"
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-300 ${
                        isEnabled ? "translate-x-5" : ""
                      }`}
                    />
                  </button>
                </div>

                {!isEnabled && (
                  <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[10px] text-amber-900 dark:text-amber-200 leading-snug">
                    <strong>Notice:</strong> {item.impactIfDisabled}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-[#EADDF5] dark:border-[#38264F] flex justify-end">
          <button
            onClick={onClose}
            className="py-2.5 px-6 rounded-xl bg-[#5B2A86] text-white font-bold text-xs hover:bg-[#431C64]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
