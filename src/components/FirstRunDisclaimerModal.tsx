"use client";

import React, { useState } from "react";
import { nativeHaptics } from "@/lib/native";

export function FirstRunDisclaimerModal({
  onAccept,
}: {
  onAccept: () => void;
}) {
  const [isAdult, setIsAdult] = useState(false);
  const [understandsLimits, setUnderstandsLimits] = useState(false);

  const canProceed = isAdult && understandsLimits;

  const handleProceed = () => {
    if (!canProceed) return;
    nativeHaptics.medium();
    onAccept();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-6 shadow-2xl border border-primary/20 flex flex-col space-y-4">
        {/* Warning Icon & Header */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-error-container/50 flex items-center justify-center text-error flex-shrink-0">
            <span className="material-symbols-outlined text-[26px]">gavel</span>
          </div>
          <div>
            <h2 className="text-base font-bold text-on-surface">How SaathSure Works &amp; Its Limits</h2>
            <p className="text-[11px] text-secondary font-semibold">Important Safety Notice</p>
          </div>
        </div>

        {/* Content Box */}
        <div className="bg-surface-container-low dark:bg-surface-container/40 rounded-xl p-3.5 space-y-2 text-xs text-on-surface-variant leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[18px] flex-shrink-0 mt-0.5">
              info
            </span>
            <p>
              <strong className="text-on-surface">NOT connected to Police or 112:</strong> SaathSure is a peer-to-peer personal companion. It alerts your trusted circle, not emergency dispatch centers.
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-tertiary-container dark:text-tertiary-fixed text-[18px] flex-shrink-0 mt-0.5">
              emergency
            </span>
            <p>
              <strong className="text-on-surface">In Immediate Danger:</strong> Always dial <strong>112 (National Emergency Number)</strong> directly. Do not rely solely on mobile apps.
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[18px] flex-shrink-0 mt-0.5">
              lock
            </span>
            <p>
              <strong className="text-on-surface">Zero Spyware:</strong> Your telemetry is end-to-end encrypted with zero background ads or third-party sale.
            </p>
          </div>
        </div>

        {/* Checkboxes */}
        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer text-xs select-none">
            <input
              type="checkbox"
              checked={understandsLimits}
              onChange={(e) => setUnderstandsLimits(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-primary accent-primary cursor-pointer"
            />
            <span className="text-on-surface">
              I understand that SaathSure alerts my private Guardians and does <strong>not</strong> substitute calling 112 in life-threatening distress.
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer text-xs select-none">
            <input
              type="checkbox"
              checked={isAdult}
              onChange={(e) => setIsAdult(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-primary accent-primary cursor-pointer"
            />
            <span className="text-on-surface">
              I confirm that I am <strong>18 years of age or older</strong> (or have guardian consent).
            </span>
          </label>
        </div>

        {/* Action */}
        <button
          onClick={handleProceed}
          disabled={!canProceed}
          className="w-full h-12 rounded-full bg-primary-container disabled:bg-surface-container-high disabled:text-outline text-white font-bold text-xs shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-1.5"
        >
          <span>Acknowledge &amp; Continue</span>
          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </button>
      </div>
    </div>
  );
}
