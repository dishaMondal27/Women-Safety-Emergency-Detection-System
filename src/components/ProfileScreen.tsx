"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useTheme } from "./ThemeProvider";
import { nativeHaptics } from "@/lib/native";
import { authenticatedFetch } from "@/lib/api";

const TRIGGERS_STORAGE_KEY = "saathsure_profile_triggers";

export function ProfileScreen({
  userName,
  userEmail,
  userPhone,
  userAvatar,
  isLoading = false,
  onEditProfile,
  onOpenHistory,
  onOpenSafeHavens,
  onOpenAuditLogs,
  onOpenSafetyTips,
  onLogout,
}: {
  userName?: string;
  userEmail?: string;
  userPhone?: string | null;
  userAvatar?: string;
  isLoading?: boolean;
  onEditProfile?: () => void;
  onOpenHistory?: () => void;
  onOpenSafeHavens?: () => void;
  onOpenAuditLogs?: () => void;
  onOpenSafetyTips?: () => void;
  onLogout?: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const [fallDetection, setFallDetection] = useState(true);
  const [shakeSos, setShakeSos] = useState(true);
  const [voiceHotword, setVoiceHotword] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [medicalStatus, setMedicalStatus] = useState<{
    loading: boolean;
    configured: boolean;
    bloodType?: string | null;
  }>({ loading: true, configured: false });

  useEffect(() => {
    setImgError(false);
  }, [userAvatar]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(TRIGGERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.fallDetection === "boolean") setFallDetection(parsed.fallDetection);
        if (typeof parsed.shakeSos === "boolean") setShakeSos(parsed.shakeSos);
        if (typeof parsed.voiceHotword === "boolean") setVoiceHotword(parsed.voiceHotword);
      }
    } catch {}

    let mounted = true;
    authenticatedFetch("/api/medical")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!mounted) return;
        const p = json?.data?.profile;
        const hasInfo = Boolean(
          p && (p.bloodType || p.allergies || p.medications || p.notes)
        );
        setMedicalStatus({
          loading: false,
          configured: hasInfo,
          bloodType: p?.bloodType || null,
        });
      })
      .catch(() => {
        if (mounted) {
          setMedicalStatus({ loading: false, configured: false });
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const persistTriggerToggle = (
    key: "fallDetection" | "shakeSos" | "voiceHotword",
    nextVal: boolean
  ) => {
    const nextState = {
      fallDetection,
      shakeSos,
      voiceHotword,
      [key]: nextVal,
    };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(TRIGGERS_STORAGE_KEY, JSON.stringify(nextState));
        window.dispatchEvent(new Event("saathsure_triggers_updated"));
      } catch {}
    }
  };

  const cleanAvatar = userAvatar?.trim() || "";

  return (
    <div className="flex flex-col w-full px-4 py-3 space-y-4">
      {/* Profile Header */}
      <div className="bg-surface-container-low dark:bg-surface-container/60 rounded-2xl p-5 shadow-sm border border-primary/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative flex-shrink-0">
            {isLoading ? (
              <div className="w-16 h-16 rounded-full bg-surface-container-high dark:bg-surface-container animate-pulse ring-4 ring-primary/20" />
            ) : cleanAvatar && !imgError ? (
              <img
                src={cleanAvatar}
                alt={userName || "Profile"}
                onError={() => setImgError(true)}
                className="w-16 h-16 rounded-full object-cover ring-4 ring-primary/20"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-primary/10 dark:bg-primary-container/40 flex items-center justify-center text-primary dark:text-primary-fixed ring-4 ring-primary/20">
                <span className="material-symbols-outlined text-[32px]">person</span>
              </div>
            )}
            <span className="absolute bottom-0 right-0 w-4 h-4 bg-emerald-500 rounded-full ring-2 ring-surface-container-lowest" />
          </div>
          <div className="min-w-0">
            {isLoading || !userName ? (
              <div className="space-y-1.5 py-1">
                <div className="h-5 w-32 bg-surface-container-high dark:bg-surface-container rounded-md animate-pulse" />
                <div className="h-3.5 w-44 bg-surface-container-high dark:bg-surface-container rounded-md animate-pulse" />
              </div>
            ) : (
              <>
                <h1 className="text-lg font-bold text-on-surface truncate">{userName}</h1>
                <p className="text-xs text-on-surface-variant truncate">{userEmail}</p>
                {userPhone && (
                  <p className="text-[11px] text-secondary font-medium truncate mt-0.5">{userPhone}</p>
                )}
              </>
            )}
            <Link
              href="/medical"
              className={`inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-opacity hover:opacity-85 ${
                medicalStatus.loading
                  ? "bg-surface-container text-on-surface-variant"
                  : medicalStatus.configured
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  medicalStatus.loading
                    ? "bg-on-surface-variant animate-pulse"
                    : medicalStatus.configured
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />
              {medicalStatus.loading
                ? "Checking Medical ID..."
                : medicalStatus.configured
                ? `Medical ID Active${medicalStatus.bloodType ? ` • ${medicalStatus.bloodType}` : ""}`
                : "Set Up Medical ID"}
            </Link>
          </div>
        </div>

        {onEditProfile && (
          <button
            onClick={() => {
              nativeHaptics.light();
              onEditProfile();
            }}
            className="self-start sm:self-center px-3.5 py-1.5 rounded-full bg-primary/10 dark:bg-primary-container/40 text-primary dark:text-primary-fixed hover:bg-primary/20 text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
          >
            <span className="material-symbols-outlined text-[16px]">edit</span>
            <span>Edit Profile</span>
          </button>
        )}
      </div>

      {/* Hardware Safety Detection Toggles */}
      <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 space-y-3">
        <h3 className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
          Trigger Preferences (Saved Locally)
        </h3>

        <div className="flex items-center justify-between py-1">
          <div>
            <p className="text-sm font-semibold text-on-surface">Fall &amp; Impact Detection</p>
            <p className="text-[11px] text-on-surface-variant">
              Accelerometry auto-SOS if sudden drop detected
            </p>
          </div>
          <button
            onClick={() => {
              const next = !fallDetection;
              setFallDetection(next);
              persistTriggerToggle("fallDetection", next);
              nativeHaptics.light();
            }}
            className={`w-11 h-6 rounded-full relative transition-colors ${
              fallDetection ? "bg-primary-container" : "bg-surface-container-highest"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                fallDetection ? "right-0.5" : "left-0.5"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between py-1">
          <div>
            <p className="text-sm font-semibold text-on-surface">Shake 3 Times SOS</p>
            <p className="text-[11px] text-on-surface-variant">
              Discreet physical gesture to start countdown
            </p>
          </div>
          <button
            onClick={() => {
              const next = !shakeSos;
              setShakeSos(next);
              persistTriggerToggle("shakeSos", next);
              nativeHaptics.light();
            }}
            className={`w-11 h-6 rounded-full relative transition-colors ${
              shakeSos ? "bg-primary-container" : "bg-surface-container-highest"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                shakeSos ? "right-0.5" : "left-0.5"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between py-1">
          <div>
            <p className="text-sm font-semibold text-on-surface">Voice Trigger (&quot;Bachao&quot;)</p>
            <p className="text-[11px] text-on-surface-variant">
              Continuous on-device offline keyword listener
            </p>
          </div>
          <button
            onClick={() => {
              const next = !voiceHotword;
              setVoiceHotword(next);
              persistTriggerToggle("voiceHotword", next);
              nativeHaptics.light();
            }}
            className={`w-11 h-6 rounded-full relative transition-colors ${
              voiceHotword ? "bg-primary-container" : "bg-surface-container-highest"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                voiceHotword ? "right-0.5" : "left-0.5"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Theme & Display Options */}
      <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 space-y-3">
        <h3 className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
          Appearance &amp; Privacy
        </h3>

        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[20px]">
              {theme === "dark" ? "dark_mode" : "light_mode"}
            </span>
            <div>
              <p className="text-sm font-semibold text-on-surface">Dark Mode</p>
              <p className="text-[11px] text-on-surface-variant">
                {theme === "dark" ? "High-contrast nighttime theme" : "Calm lavender daylight theme"}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              toggleTheme();
              nativeHaptics.light();
            }}
            className={`w-11 h-6 rounded-full relative transition-colors ${
              theme === "dark" ? "bg-primary-container" : "bg-surface-container-highest"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                theme === "dark" ? "right-0.5" : "left-0.5"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Quick Navigation Links */}
      <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-2 shadow-sm border border-primary/10 divide-y divide-primary/10">
        <Link
          href="/medical"
          className="flex items-center justify-between p-3 hover:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-rose-600 text-[20px]">
              medical_services
            </span>
            <span className="text-xs font-semibold text-on-surface">Emergency Medical ID Card</span>
          </div>
          <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
            chevron_right
          </span>
        </Link>

        {onOpenHistory && (
          <button
            onClick={onOpenHistory}
            className="w-full flex items-center justify-between p-3 hover:bg-surface-container-low transition-colors text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[20px]">
                history
              </span>
              <span className="text-xs font-semibold text-on-surface">Incident History &amp; Audits</span>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
              chevron_right
            </span>
          </button>
        )}

        {onOpenSafeHavens && (
          <button
            onClick={onOpenSafeHavens}
            className="w-full flex items-center justify-between p-3 hover:bg-surface-container-low transition-colors text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-emerald-600 text-[20px]">
                local_pharmacy
              </span>
              <span className="text-xs font-semibold text-on-surface">Verified Safe Havens</span>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
              chevron_right
            </span>
          </button>
        )}

        {onOpenAuditLogs && (
          <button
            onClick={onOpenAuditLogs}
            className="w-full flex items-center justify-between p-3 hover:bg-surface-container-low transition-colors text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-secondary text-[20px]">
                visibility
              </span>
              <span className="text-xs font-semibold text-on-surface">Evidence Access Audit Log</span>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
              chevron_right
            </span>
          </button>
        )}

        {onOpenSafetyTips && (
          <button
            onClick={onOpenSafetyTips}
            className="w-full flex items-center justify-between p-3 hover:bg-surface-container-low transition-colors text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-amber-600 text-[20px]">
                menu_book
              </span>
              <span className="text-xs font-semibold text-on-surface">Safety Tips &amp; Legal Rights</span>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
              chevron_right
            </span>
          </button>
        )}

        <Link
          href="/privacy"
          className="flex items-center justify-between p-3 hover:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[20px]">
              security
            </span>
            <span className="text-xs font-semibold text-on-surface">Privacy &amp; Data Rights</span>
          </div>
          <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
            chevron_right
          </span>
        </Link>

        {onLogout && (
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-between p-3 text-error hover:bg-error-container/20 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px]">logout</span>
              <span className="text-xs font-semibold">Sign Out</span>
            </div>
            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
          </button>
        )}
      </div>
    </div>
  );
}
