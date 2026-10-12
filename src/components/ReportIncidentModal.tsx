"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  MapPin,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Loader2,
  Info,
} from "lucide-react";

interface ReportIncidentModalProps {
  isOpen: boolean;
  onClose: () => void;
  userCoords: { lat: number; lng: number };
  onReportSubmitted: () => void;
}

export function ReportIncidentModal({
  isOpen,
  onClose,
  userCoords,
  onReportSubmitted,
}: ReportIncidentModalProps) {
  const [category, setCategory] = useState<
    | "verbal_harassment"
    | "stalking_following"
    | "physical_threat"
    | "poor_lighting"
    | "suspicious_group"
    | "isolated_area"
  >("poor_lighting");
  const [optInAccepted, setOptInAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const categories = [
    { id: "poor_lighting", label: "Poor Lighting / Dark Stretch", icon: "💡" },
    { id: "suspicious_group", label: "Suspicious Group / Loitering", icon: "👥" },
    { id: "verbal_harassment", label: "Catcalling / Verbal Harassment", icon: "🗣️" },
    { id: "stalking_following", label: "Stalking / Followed", icon: "👁️" },
    { id: "physical_threat", label: "Physical Threat / Grab Attempt", icon: "⚠️" },
    { id: "isolated_area", label: "Desolate / No Security Corridor", icon: "🚧" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!optInAccepted) {
      alert("Please check the explicit opt-in confirmation checkbox to proceed.");
      return;
    }

    setIsSubmitting(true);
    setSuccessMessage(null);

    try {
      const deviceId =
        (typeof window !== "undefined" && localStorage.getItem("saathsure_device_anon_id")) ||
        "dev-" + Math.random().toString(36).substring(2, 12);
      if (typeof window !== "undefined") {
        localStorage.setItem("saathsure_device_anon_id", deviceId);
      }

      const res = await fetch("/api/community/heatmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          latitude: userCoords.lat,
          longitude: userCoords.lng,
          deviceId,
          userOptIn: true,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setSuccessMessage(
          "Report recorded anonymously on the coarse 100m grid! It will publish in 15 minutes to preserve your privacy."
        );
        setTimeout(() => {
          onReportSubmitted();
          onClose();
        }, 2500);
      } else {
        alert(json.message || "Failed to submit report.");
      }
    } catch (err: any) {
      alert("Submission error: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-[#20152D] rounded-3xl border border-[#EADDF5] dark:border-[#3A2254] shadow-2xl p-6 text-[#2B2140] dark:text-[#EADDF5] space-y-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#5B2A86] dark:text-[#EADDF5]">
                Report Safety Concern
              </h3>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Contribute an anonymous point to community heatmap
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

        {/* Privacy & k-anonymity Guarantees */}
        <div className="p-3.5 rounded-2xl bg-[#FAF6FD] dark:bg-[#1E122B] border border-[#EADDF5] dark:border-[#38264F] space-y-1.5 text-xs text-[#73648B] dark:text-[#A798C0] leading-relaxed">
          <div className="flex items-center space-x-1.5 font-bold text-[#5B2A86] dark:text-[#DC96E6]">
            <Lock className="w-3.5 h-3.5" />
            <span>Strict Privacy Safeguards</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-[11px]">
            <li><strong>Zero User Reference:</strong> Stored disconnected from your profile or phone number.</li>
            <li><strong>Coarse 100m Grid:</strong> Coordinates rounded so individual houses cannot be pinpointed.</li>
            <li><strong>3-Report Threshold:</strong> Shown on map only once a cell has at least 3 distinct reports.</li>
            <li><strong>Publication Delay:</strong> Withheld for 15-30 minutes so your current location is never revealed.</li>
          </ul>
        </div>

        {successMessage ? (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex items-center space-x-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Category Selection */}
            <div>
              <label className="text-xs font-bold text-[#2B2140] dark:text-white block mb-2">
                Incident Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id as any)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition flex items-center space-x-2 ${
                      category === c.id
                        ? "bg-[#5B2A86] text-white border-[#5B2A86] font-bold shadow-sm"
                        : "bg-white dark:bg-[#261B36] border-[#EADDF5] dark:border-[#38264F] text-[#2B2140] dark:text-[#EADDF5] hover:border-[#B15CBE]"
                    }`}
                  >
                    <span>{c.icon}</span>
                    <span className="truncate">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Approximate location preview */}
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#1E122B] border border-gray-200 dark:border-gray-800 text-[11px] text-[#73648B] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-[#5B2A86] dark:text-[#DC96E6]" />
                <span>
                  Coarse Grid: ~{(Math.round(userCoords.lat * 1000) / 1000).toFixed(3)}°N,{" "}
                  {(Math.round(userCoords.lng * 1000) / 1000).toFixed(3)}°E
                </span>
              </div>
              <span className="text-[10px] bg-purple-100 dark:bg-purple-900/40 text-[#5B2A86] dark:text-[#DC96E6] px-2 py-0.5 rounded font-mono font-bold">
                100m grid
              </span>
            </div>

            {/* Explicit Opt-In Checkbox */}
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <label className="flex items-start space-x-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={optInAccepted}
                  onChange={(e) => setOptInAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#5B2A86] rounded"
                />
                <span className="text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                  <strong>Explicit Opt-in:</strong> I confirm I am voluntarily contributing this
                  unverified safety observation to help protect fellow pedestrians on the coarse
                  crowdsourced heatmap layer.
                </span>
              </label>
            </div>

            <div className="pt-2 border-t border-[#EADDF5] dark:border-[#38264F] flex items-center space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-4 rounded-xl bg-gray-100 dark:bg-[#2E2042] text-[#2B2140] dark:text-white font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!optInAccepted || isSubmitting}
                className="flex-1 py-3 px-4 rounded-xl bg-[#5B2A86] hover:bg-[#431C64] text-white font-bold text-xs flex items-center justify-center space-x-2 transition disabled:opacity-50 shadow-md"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting Anonymously...</span>
                  </>
                ) : (
                  <span>Submit Anonymous Report</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
