"use client";

import React, { useState } from "react";
import { authenticatedFetch } from "@/lib/api";
import {
  Compass,
  MapPin,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Clock,
  ArrowRight,
  AlertTriangle,
  Sliders,
  CheckCircle2,
  Copy,
  Check,
  Send,
  Navigation,
} from "lucide-react";
import { nativeHaptics, nativeNotifications } from "@/lib/native";

export interface TripSession {
  id: string;
  destination: string;
  expectedDurationMinutes: number;
  deviationThresholdMeters: number;
  gracePeriodSec: number;
  sharedContactName?: string;
  sharedContactPhone?: string;
  shareUrl?: string;
  startedAt: number;
  status: "active" | "completed" | "deviated_alert";
}

interface TripModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTrip: (session: TripSession) => void;
  contacts: Array<{ id: string; name: string; phone: string; priorityTier: number }>;
}

export function TripModeModal({
  isOpen,
  onClose,
  onStartTrip,
  contacts,
}: TripModeModalProps) {
  const [destinationInput, setDestinationInput] = useState("");
  const [routeSnippetInput, setRouteSnippetInput] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [selectedContactId, setSelectedContactId] = useState(
    contacts.length > 0 ? contacts[0].id : ""
  );
  const [deviationThreshold, setDeviationThreshold] = useState(200); // 200m
  const [gracePeriod, setGracePeriod] = useState(45); // 45 seconds

  // Rideshare quick templates
  const templates = [
    { label: "Home (Late Commute)", dest: "Flat 402, Greenfield Heights, City Center", min: 30 },
    { label: "Metro / Railway Station", dest: "Durgapur Junction Metro Station Gate 2", min: 20 },
    { label: "Workplace / Campus", dest: "NIT Tech Hub Campus Gate 3", min: 15 },
  ];

  if (!isOpen) return null;

  const handleStart = async () => {
    if (!destinationInput.trim()) {
      alert("Please enter or paste an expected destination.");
      return;
    }

    await nativeHaptics.impact("heavy");

    const selectedContact = contacts.find((c) => c.id === selectedContactId);

    // Call Step 6 Share Link API to get encrypted share URL
    let shareUrl = `/share/demo-${Date.now().toString(36)}`;
    try {
      const res = await authenticatedFetch("/api/location/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresInHours: 6 }),
      });
      const json = await res.json();
      if (json.success && json.data?.shareUrl) {
        shareUrl = json.data.shareUrl;
      }
    } catch {}

    const session: TripSession = {
      id: "trip-" + Date.now(),
      destination: destinationInput.trim(),
      expectedDurationMinutes: durationMinutes,
      deviationThresholdMeters: deviationThreshold,
      gracePeriodSec: gracePeriod,
      sharedContactName: selectedContact?.name || "Safety Circle",
      sharedContactPhone: selectedContact?.phone || "+91 98765 43210",
      shareUrl,
      startedAt: Date.now(),
      status: "active",
    };

    onStartTrip(session);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-[#20152D] rounded-3xl border border-[#EADDF5] dark:border-[#3A2254] shadow-2xl p-6 text-[#2B2140] dark:text-[#EADDF5] space-y-5 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-[#5B2A86] dark:text-[#DC96E6] flex items-center justify-center">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#5B2A86] dark:text-[#EADDF5]">
                Trip Mode
              </h3>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Route corridor monitoring &amp; deviation alerting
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

        {/* Protection Mode Guarantee Banner */}
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start space-x-3">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
            <strong>Automatic Protection Mode:</strong> Starting Trip Mode automatically turns on
            background GPS tracking with foreground service, monitoring inactivity, location jumps,
            and route deviation with screen locked.
          </div>
        </div>

        {/* Destination & Rideshare link input */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#2B2140] dark:text-white block">
            Expected Destination or Rideshare Ride
          </label>
          <input
            type="text"
            value={destinationInput}
            onChange={(e) => setDestinationInput(e.target.value)}
            placeholder="Type address or paste Uber/Ola/Rapido tracking link..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDF5] dark:border-[#38264F] bg-[#FAF6FD] dark:bg-[#1E122B] text-xs text-[#2B2140] dark:text-white placeholder-gray-400 focus:outline-none focus:border-[#5B2A86]"
          />

          {/* Quick presets */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {templates.map((t, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setDestinationInput(t.dest);
                  setDurationMinutes(t.min);
                }}
                className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-[#5B2A86] dark:text-[#DC96E6] border border-[#EADDF5] dark:border-[#38264F] hover:bg-purple-100"
              >
                {t.label} ({t.min}m)
              </button>
            ))}
          </div>
        </div>

        {/* Duration & Contact Sharing */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold text-[#2B2140] dark:text-white block">
              Estimated Duration
            </label>
            <div className="mt-1 flex items-center space-x-1.5">
              <input
                type="number"
                min={5}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10) || 15)}
                className="w-full px-3 py-2 rounded-xl border border-[#EADDF5] dark:border-[#38264F] bg-[#FAF6FD] dark:bg-[#1E122B] text-xs font-bold text-[#2B2140] dark:text-white"
              />
              <span className="text-xs text-[#73648B]">mins</span>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[#2B2140] dark:text-white block">
              Share Trip With Contact
            </label>
            <select
              value={selectedContactId}
              onChange={(e) => setSelectedContactId(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-[#EADDF5] dark:border-[#38264F] bg-[#FAF6FD] dark:bg-[#1E122B] text-xs font-bold text-[#2B2140] dark:text-white"
            >
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone.slice(-4)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Route Deviation Sensitivity Settings */}
        <div className="p-3.5 rounded-2xl bg-[#FAF6FD] dark:bg-[#1E122B] border border-[#EADDF5] dark:border-[#38264F] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#2B2140] dark:text-white flex items-center space-x-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#5B2A86] dark:text-[#DC96E6]" />
              <span>Route Deviation Rule Parameters</span>
            </span>
            <span className="text-[10px] text-purple-600 dark:text-purple-300 font-bold">
              Step 14 Rule
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <span className="text-[#73648B] dark:text-[#A798C0] block">Drift Threshold:</span>
              <span className="font-bold text-[#2B2140] dark:text-white">{deviationThreshold} meters</span>
              <input
                type="range"
                min={100}
                max={500}
                step={50}
                value={deviationThreshold}
                onChange={(e) => setDeviationThreshold(parseInt(e.target.value, 10))}
                className="w-full mt-1 accent-[#5B2A86]"
              />
            </div>
            <div>
              <span className="text-[#73648B] dark:text-[#A798C0] block">Grace Period:</span>
              <span className="font-bold text-[#2B2140] dark:text-white">{gracePeriod} seconds</span>
              <input
                type="range"
                min={20}
                max={120}
                step={5}
                value={gracePeriod}
                onChange={(e) => setGracePeriod(parseInt(e.target.value, 10))}
                className="w-full mt-1 accent-[#5B2A86]"
              />
            </div>
          </div>
          <p className="text-[10px] text-[#73648B] dark:text-[#A798C0] leading-snug">
            If vehicle or walker moves &gt; {deviationThreshold}m away from destination corridor for &gt; {gracePeriod}s,
            SaathSure starts the loud 30s countdown and then initiates the Step 10 SOS alert pipeline.
          </p>
        </div>

        {/* Start Button */}
        <div className="pt-2 border-t border-[#EADDF5] dark:border-[#38264F] flex items-center space-x-3">
          <button
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-gray-100 dark:bg-[#2E2042] text-[#2B2140] dark:text-white font-bold text-xs"
          >
            Cancel
          </button>
          <button
            onClick={handleStart}
            className="flex-1 py-3 px-4 rounded-xl bg-[#5B2A86] hover:bg-[#431C64] text-white font-extrabold text-xs flex items-center justify-center space-x-2 shadow-lg transition"
          >
            <Navigation className="w-4 h-4" />
            <span>Start Trip &amp; Protection Mode</span>
          </button>
        </div>
      </div>
    </div>
  );
}
