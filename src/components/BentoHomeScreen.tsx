"use client";

import React, { useState, useRef, useEffect } from "react";
import { nativeHaptics } from "@/lib/native";
import { Guardian } from "@/lib/mock";
import { contactsApi, safeHavensApi } from "@/lib/api";

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function BentoHomeScreen({
  userName,
  isLoading = false,
  onSosTriggered,
  onNavigateTab,
  onOpenFakeCall,
  onOpenSafeHavens,
  onAddGuardian,
  checkInRemaining = null,
  onOpenCheckIn,
  onExtendCheckIn,
  onConfirmSafeCheckIn,
  guardians: initialGuardians,
}: {
  userName?: string;
  isLoading?: boolean;
  onSosTriggered: () => void;
  onNavigateTab: (tab: "home" | "live-share" | "circle" | "tools" | "tips" | "safe-havens" | "history") => void;
  onOpenFakeCall: () => void;
  onOpenSafeHavens: () => void;
  onAddGuardian?: () => void;
  checkInRemaining?: number | null;
  onOpenCheckIn?: () => void;
  onExtendCheckIn?: (extraMinutes: number) => void;
  onConfirmSafeCheckIn?: () => void;
  guardians?: Guardian[];
}) {
  const [guardians, setGuardians] = useState<Guardian[]>(initialGuardians || []);
  const [isLoadingGuardians, setIsLoadingGuardians] = useState<boolean>(!initialGuardians);

  useEffect(() => {
    if (initialGuardians !== undefined) {
      setGuardians(initialGuardians);
      setIsLoadingGuardians(false);
      return;
    }
    let isMounted = true;
    setIsLoadingGuardians(true);
    contactsApi.getAll().then((data) => {
      if (isMounted) {
        setGuardians(data);
        setIsLoadingGuardians(false);
      }
    }).catch(() => {
      if (isMounted) {
        setGuardians([]);
        setIsLoadingGuardians(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [initialGuardians]);

  const totalGuardiansCount = guardians.length;
  const activeGuardiansCount = guardians.filter(
    (g) => g.status === "available" || g.status === "watching"
  ).length;
  const [holding, setHolding] = useState(false);
  const [progressOffset, setProgressOffset] = useState(276);
  const [helperText, setHelperText] = useState("Press & hold in distress • Haptic cancel available within 5s");
  const [isDistress, setIsDistress] = useState(false);
  const [safeConfirmed, setSafeConfirmed] = useState(false);
  const [sirenActive, setSirenActive] = useState(false);
  const [battery, setBattery] = useState<{ level: number; charging: boolean } | null>(null);
  const [gpsState, setGpsState] = useState<{
    status: "granted" | "denied" | "prompt" | "checking";
    accuracy?: number;
  }>({ status: "prompt" });
  const [nearbyStats, setNearbyStats] = useState<{
    totalCount: number | null;
    nearestPolice: { name: string; distance: string } | null;
  }>({ totalCount: null, nearestPolice: null });
  const [fallDetectEnabled, setFallDetectEnabled] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Live Battery telemetry (when browser exposes Battery Status API)
    let batteryRef: any = null;
    const syncBattery = () => {
      if (!batteryRef) return;
      setBattery({
        level: Math.round(batteryRef.level * 100),
        charging: Boolean(batteryRef.charging),
      });
    };
    if ("getBattery" in navigator) {
      (navigator as any)
        .getBattery()
        .then((bat: any) => {
          batteryRef = bat;
          syncBattery();
          bat.addEventListener("levelchange", syncBattery);
          bat.addEventListener("chargingchange", syncBattery);
        })
        .catch(() => {});
    }

    // 2. Live trigger preference sync with ProfileScreen
    const loadTriggers = () => {
      try {
        const saved = localStorage.getItem("saathsure_profile_triggers");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.fallDetection === "boolean") {
            setFallDetectEnabled(parsed.fallDetection);
          }
        }
      } catch {}
    };
    loadTriggers();
    window.addEventListener("saathsure_triggers_updated", loadTriggers);
    window.addEventListener("storage", loadTriggers);

    // 3. Non-intrusive geolocation permission check + nearby police lookup if already granted
    let mounted = true;
    const readGpsAndServices = () => {
      if (!navigator.geolocation) {
        setGpsState({ status: "denied" });
        return;
      }
      setGpsState((prev) => ({ ...prev, status: "checking" }));
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!mounted) return;
          setGpsState({ status: "granted", accuracy: pos.coords.accuracy });
          safeHavensApi
            .getNearby(pos.coords.latitude, pos.coords.longitude, 5)
            .then((havens) => {
              if (!mounted) return;
              const police = havens.find((h) => h.type === "police") || null;
              setNearbyStats({
                totalCount: havens.length,
                nearestPolice: police
                  ? { name: police.name, distance: police.distance }
                  : null,
              });
            })
            .catch(() => {});
        },
        (err) => {
          if (!mounted) return;
          if (err.code === err.PERMISSION_DENIED) {
            setGpsState({ status: "denied" });
          } else {
            setGpsState({ status: "prompt" });
          }
        },
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
      );
    };

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((perm) => {
          if (!mounted) return;
          if (perm.state === "granted") {
            readGpsAndServices();
          } else if (perm.state === "denied") {
            setGpsState({ status: "denied" });
          } else {
            setGpsState({ status: "prompt" });
          }
        })
        .catch(() => {});
    }

    return () => {
      mounted = false;
      window.removeEventListener("saathsure_triggers_updated", loadTriggers);
      window.removeEventListener("storage", loadTriggers);
      if (batteryRef) {
        batteryRef.removeEventListener("levelchange", syncBattery);
        batteryRef.removeEventListener("chargingchange", syncBattery);
      }
    };
  }, []);

  const timerRef = useRef<number | null>(null);
  const startTimestampRef = useRef<number>(0);
  const DURATION = 1500; // 1.5s
  const MAX_OFFSET = 276;

  const startHold = (e: React.SyntheticEvent) => {
    e.preventDefault();
    setHolding(true);
    setIsDistress(true);
    setHelperText("Keep holding! Triggering emergency alert...");
    startTimestampRef.current = performance.now();
    nativeHaptics.light();

    const update = () => {
      const elapsed = performance.now() - startTimestampRef.current;
      const ratio = Math.min(elapsed / DURATION, 1);
      const current = MAX_OFFSET - MAX_OFFSET * ratio;
      setProgressOffset(current);

      if (ratio < 1) {
        timerRef.current = requestAnimationFrame(update);
      } else {
        // Complete!
        setProgressOffset(0);
        setHolding(false);
        setHelperText("SOS Dispatched to Guardians and 112!");
        nativeHaptics.heavy();
        onSosTriggered();
      }
    };
    timerRef.current = requestAnimationFrame(update);
  };

  const cancelHold = () => {
    if (timerRef.current) cancelAnimationFrame(timerRef.current);
    setHolding(false);
    setIsDistress(false);
    setProgressOffset(MAX_OFFSET);
    setHelperText("Press & hold in distress • Haptic cancel available within 5s");
  };

  const handleSafeCheckIn = async () => {
    nativeHaptics.medium();
    if (onConfirmSafeCheckIn && checkInRemaining !== null && checkInRemaining > 0) {
      await onConfirmSafeCheckIn();
    }
    setSafeConfirmed(true);
    setTimeout(() => {
      setSafeConfirmed(false);
    }, 2500);
  };

  const handleTestSiren = () => {
    setSirenActive(true);
    nativeHaptics.heavy();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        setTimeout(() => {
          try {
            osc.stop();
            ctx.close();
          } catch {}
        }, 500);
      }
    } catch {}
    setTimeout(() => {
      setSirenActive(false);
    }, 1000);
  };

  return (
    <div className="flex flex-col w-full px-4 py-3 space-y-4">
      {/* Floating Gentle Welcome & Assurance Banner */}
      <div className="flex items-center justify-between bg-surface-container-lowest/80 dark:bg-[#1E1329]/80 backdrop-blur-md rounded-xl p-3 px-4 shadow-sm border border-primary/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-10 h-10 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[22px]">
              health_and_safety
            </span>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-surface-container-lowest" />
          </div>
          <div className="min-w-0">
            {isLoading || !userName ? (
              <div data-testid="greeting-skeleton" className="space-y-1.5 py-0.5" role="status" aria-label="Loading profile">
                <div className="h-2.5 w-16 bg-surface-container-high dark:bg-surface-container rounded-full animate-pulse" />
                <div className="h-5 w-36 bg-surface-container-high dark:bg-surface-container rounded-md animate-pulse" />
              </div>
            ) : (
              <>
                <p className="text-[11px] font-bold text-secondary uppercase tracking-wider">
                  Active Shield
                </p>
                <h2 className="text-base font-bold text-on-surface truncate">
                  {getTimeGreeting()}, {userName}
                </h2>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 bg-surface-container-low dark:bg-surface-container px-3 py-1 rounded-full">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs text-primary dark:text-primary-fixed font-bold">Encrypted</span>
        </div>
      </div>

      {/* BENTO ITEM 1: Safe Shield Master Tile (Full Width) */}
      <div className="relative overflow-hidden rounded-2xl bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-xl p-5 shadow-glass border border-primary/10">
        {/* Ambient organic gradient glow */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-secondary-fixed/40 dark:bg-secondary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-12 w-44 h-44 bg-surface-container-high/60 dark:bg-primary/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative flex flex-col items-center text-center">
          {/* Pulsing Safety Halo Visual */}
          <div className="relative flex items-center justify-center mb-3">
            <svg className="w-32 h-32" fill="none" viewBox="0 0 140 140">
              <circle
                className="stroke-primary-fixed-dim/40 dark:stroke-primary-fixed/20"
                cx="70"
                cy="70"
                r="64"
                strokeDasharray="4 6"
                strokeWidth="2"
              />
              <circle
                className="stroke-secondary-fixed dark:stroke-secondary/40 fill-surface-container-low/60 dark:fill-surface-container/20"
                cx="70"
                cy="70"
                r="54"
                strokeWidth="2"
              />
              <circle className="fill-surface-container-high dark:fill-surface-container" cx="70" cy="70" r="42" />
            </svg>
            {/* Safe Shield Icon Center */}
            <div className="absolute flex flex-col items-center justify-center">
              <span
                className="material-symbols-outlined text-primary dark:text-primary-fixed text-[38px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                verified_user
              </span>
              <span className="text-[10px] font-bold text-primary dark:text-primary-fixed mt-0.5 tracking-wider">
                PROTECTED
              </span>
            </div>
          </div>

          <h1 className="text-xl font-bold text-on-surface">
            {totalGuardiansCount > 0 ? "Safety Circle Armed" : "Complete Your Safety Circle"}
          </h1>
          <p className="text-xs text-on-surface-variant max-w-xs mt-1">
            {totalGuardiansCount > 0
              ? `${totalGuardiansCount} Guardian${totalGuardiansCount === 1 ? "" : "s"} Linked`
              : "No Guardians Added"}
            {" • "}
            {gpsState.status === "granted" && gpsState.accuracy
              ? `GPS ±${Math.round(gpsState.accuracy)}m`
              : gpsState.status === "denied"
              ? "GPS Blocked"
              : "GPS Standby"}
            {battery ? ` • Battery ${battery.level}%` : ""}
          </p>

          {/* Telemetry Status Pills */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
            <button
              type="button"
              onClick={() => onNavigateTab("live-share")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container dark:bg-surface-container-high text-on-surface-variant text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <span
                className={`material-symbols-outlined text-[15px] ${
                  gpsState.status === "granted"
                    ? "text-emerald-600"
                    : gpsState.status === "denied"
                    ? "text-rose-600"
                    : "text-amber-600"
                }`}
              >
                {gpsState.status === "granted"
                  ? "gps_fixed"
                  : gpsState.status === "denied"
                  ? "location_disabled"
                  : "my_location"}
              </span>
              {gpsState.status === "granted"
                ? gpsState.accuracy
                  ? `GPS ±${Math.round(gpsState.accuracy)}m`
                  : "GPS Locked"
                : gpsState.status === "denied"
                ? "GPS Blocked"
                : "GPS Standby"}
            </button>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container dark:bg-surface-container-high text-on-surface-variant text-xs font-semibold">
              <span className="material-symbols-outlined text-[15px] text-primary dark:text-primary-fixed">
                {battery
                  ? battery.charging
                    ? "battery_charging_full"
                    : "battery_std"
                  : "verified_user"}
              </span>
              {battery
                ? `Battery ${battery.level}%${battery.charging ? " ⚡" : ""}`
                : "112 Armed"}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container dark:bg-surface-container-high text-on-surface-variant text-xs font-semibold">
              <span className="material-symbols-outlined text-[15px] text-secondary">
                wifi_tethering
              </span>
              {fallDetectEnabled ? "Motion Pref On" : "Manual SOS"}
            </span>
          </div>

          {/* Tactile SOS Emergency Trigger */}
          <div className="w-full mt-4 pt-3 flex flex-col items-center bg-surface-container-low/70 dark:bg-surface-container/50 rounded-xl p-4 border border-primary/5">
            <div className="flex items-center justify-between w-full mb-2 px-1">
              <span className="text-xs text-on-surface-variant font-semibold">Immediate Dispatch</span>
              <span className="text-[11px] text-tertiary-container dark:text-tertiary-fixed font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-ping" /> 112 &amp; Contacts Armed
              </span>
            </div>

            {/* Circular Hold Button with Dynamic Progress SVG */}
            <div className="relative flex items-center justify-center my-2">
              <svg className="w-28 h-28 transform -rotate-90 pointer-events-none" viewBox="0 0 100 100">
                <circle
                  className="stroke-surface-container-high dark:stroke-surface-container"
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="44"
                  strokeWidth="6"
                />
                <circle
                  className="stroke-tertiary-container dark:stroke-tertiary"
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="44"
                  strokeDasharray="276"
                  strokeDashoffset={progressOffset}
                  strokeLinecap="round"
                  strokeWidth="6"
                  style={{ transition: "stroke-dashoffset 0.05s linear" }}
                />
              </svg>

              {/* Interactive Button Core */}
              <button
                aria-label="Hold for 1.5 seconds to trigger SOS"
                onMouseDown={startHold}
                onMouseUp={cancelHold}
                onMouseLeave={cancelHold}
                onTouchStart={startHold}
                onTouchEnd={cancelHold}
                className={`absolute w-20 h-20 rounded-full bg-gradient-to-br from-tertiary-container to-primary text-white flex flex-col items-center justify-center shadow-lg transition-transform select-none touch-none ${
                  holding ? "scale-95 shadow-sos" : "hover:scale-105"
                }`}
              >
                <span className="material-symbols-outlined text-[26px]">sos</span>
                <span className="text-[10px] font-bold tracking-tight">HOLD 1.5s</span>
              </button>
            </div>

            <p
              className={`text-xs mt-2 text-center transition-colors ${
                isDistress ? "text-tertiary font-bold animate-pulse" : "text-on-surface-variant"
              }`}
            >
              {helperText}
            </p>
          </div>
        </div>
      </div>

      {/* BENTO ROW 2: Live Location & Safety Check-In Timer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Card A: Live Location Sharing */}
        <div className="rounded-xl bg-surface-container-lowest/85 dark:bg-[#1E1329]/85 backdrop-blur-lg p-4 flex flex-col justify-between shadow-sm border border-primary/10">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-[10px] text-primary dark:text-primary-fixed font-bold uppercase tracking-wider">
                  Live Path
                </span>
              </div>
              <span className="text-[10px] text-secondary bg-secondary-fixed/50 dark:bg-secondary-container/30 px-2 py-0.5 rounded-full font-semibold">
                {activeGuardiansCount} Ready
              </span>
            </div>
            <h3 className="text-sm font-bold text-on-surface">Location Beacon</h3>
            <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5">
              <span className="material-symbols-outlined text-[15px] text-primary dark:text-primary-fixed">
                near_me
              </span>
              {guardians.length > 0 ? "Encrypted Live GPS Ready" : "Add Guardians to Share"}
            </p>
          </div>

          {/* Location View Map Thumbnail */}
          <div
            onClick={() => onNavigateTab("live-share")}
            className="w-full h-28 my-3 rounded-lg relative overflow-hidden bg-cover bg-center flex items-center justify-center shadow-inner cursor-pointer group"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=600&q=80')",
            }}
          >
            <div className="absolute inset-0 bg-primary/20 group-hover:bg-primary/10 transition-colors" />
            <div className="relative bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-md px-3 py-1.5 rounded-full shadow-md flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[11px] text-primary dark:text-primary-fixed font-bold">
                Open Live Escort Map
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-on-surface-variant">
              {guardians.length === 0
                ? "No guardians configured"
                : guardians.length === 1
                ? "Shared with 1 Guardian"
                : `Shared with ${guardians.length} Guardians`}
            </span>
            <button
              onClick={() => onNavigateTab("live-share")}
              className="text-xs font-bold text-primary dark:text-primary-fixed hover:underline p-1"
            >
              Manage →
            </button>
          </div>
        </div>

        {/* Card B: Safety Check-in Countdown */}
        <div className="rounded-xl bg-surface-container-lowest/85 dark:bg-[#1E1329]/85 backdrop-blur-lg p-4 flex flex-col justify-between shadow-sm border border-primary/10">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-secondary font-bold uppercase tracking-wider">
                Smart Escort
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  checkInRemaining && checkInRemaining > 0
                    ? "text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "text-on-surface-variant bg-surface-container"
                }`}
              >
                {checkInRemaining && checkInRemaining > 0 ? "Active Timer" : "Standby"}
              </span>
            </div>
            <h3 className="text-sm font-bold text-on-surface">Arrival Timer</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {checkInRemaining && checkInRemaining > 0
                ? "Auto-SOS triggers if unconfirmed"
                : "Set a timed check-in for commutes"}
            </p>
          </div>

          <div className="my-3 bg-surface-container-low dark:bg-surface-container rounded-lg p-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-primary-fixed dark:bg-primary-container flex items-center justify-center text-primary dark:text-primary-fixed font-bold text-sm">
                {checkInRemaining && checkInRemaining > 0
                  ? `${Math.ceil(checkInRemaining / 60)}m`
                  : "--"}
              </div>
              <div>
                <p className="text-[10px] text-on-surface-variant uppercase font-semibold">
                  {checkInRemaining && checkInRemaining > 0 ? "Time Remaining" : "Check-In Status"}
                </p>
                <p className="text-xs font-bold text-on-surface">
                  {checkInRemaining && checkInRemaining > 0
                    ? `${Math.floor(checkInRemaining / 60)}m ${String(checkInRemaining % 60).padStart(2, "0")}s Left`
                    : "Not Armed"}
                </p>
              </div>
            </div>
            {checkInRemaining && checkInRemaining > 0 ? (
              <button
                onClick={() => onExtendCheckIn?.(15)}
                className="px-3 py-1.5 rounded-full bg-surface-container-highest text-primary dark:text-primary-fixed text-xs font-bold active:scale-95 transition-transform"
              >
                +15m
              </button>
            ) : (
              <button
                onClick={onOpenCheckIn}
                className="px-3 py-1.5 rounded-full bg-surface-container-highest text-primary dark:text-primary-fixed text-xs font-bold active:scale-95 transition-transform"
              >
                Arm
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={checkInRemaining && checkInRemaining > 0 ? handleSafeCheckIn : onOpenCheckIn}
              className={`flex-1 min-h-[44px] rounded-full font-bold text-xs flex items-center justify-center gap-1 shadow-sm transition-all ${
                safeConfirmed
                  ? "bg-emerald-600 text-white"
                  : "bg-primary text-white hover:bg-primary-container"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {safeConfirmed ? "done_all" : checkInRemaining && checkInRemaining > 0 ? "task_alt" : "timer"}
              </span>
              {safeConfirmed
                ? "Confirmed Safe!"
                : checkInRemaining && checkInRemaining > 0
                ? "I'm Safe"
                : "Set Check-In"}
            </button>
            <button
              onClick={() => onNavigateTab("tools")}
              aria-label="Escort Options"
              className="w-11 h-11 rounded-full bg-surface-container flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">tune</span>
            </button>
          </div>
        </div>
      </div>

      {/* BENTO ROW 3: Trusted Circle / Guardians Live Status */}
      <div className="rounded-xl bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-xl p-4 shadow-sm border border-primary/10">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[20px]">
              diversity_1
            </span>
            <h3 className="text-sm font-bold text-on-surface whitespace-nowrap">My Guardians</h3>
            <span className="text-[10px] bg-surface-container-high dark:bg-surface-container text-primary dark:text-primary-fixed px-2 py-0.5 rounded-full font-bold whitespace-nowrap">
              {isLoadingGuardians
                ? "Syncing..."
                : `${totalGuardiansCount} Total · ${activeGuardiansCount} Active`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {onAddGuardian && (
              <button
                onClick={() => {
                  nativeHaptics.light();
                  onAddGuardian();
                }}
                className="px-2.5 py-1 rounded-full bg-primary/10 dark:bg-primary-container/40 text-primary dark:text-primary-fixed text-[11px] font-bold hover:bg-primary/20 transition-colors flex items-center gap-0.5"
              >
                <span className="material-symbols-outlined text-[14px]">person_add</span>
                <span>Add</span>
              </button>
            )}
            <button
              onClick={() => onNavigateTab("circle")}
              className="text-xs text-secondary font-bold flex items-center gap-0.5 hover:underline whitespace-nowrap"
            >
              Manage <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            </button>
          </div>
        </div>

        {/* Guardian List / Clean Empty & Loading States */}
        {isLoadingGuardians ? (
          <div className="space-y-2 pt-1 animate-pulse">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low/40 dark:bg-surface-container/20"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-surface-container-high/60 dark:bg-surface-container/40" />
                  <div className="space-y-1.5">
                    <div className="w-28 h-3 rounded bg-surface-container-high/60 dark:bg-surface-container/40" />
                    <div className="w-20 h-2.5 rounded bg-surface-container-high/40 dark:bg-surface-container/30" />
                  </div>
                </div>
                <div className="w-16 h-5 rounded-full bg-surface-container-high/50 dark:bg-surface-container/40" />
              </div>
            ))}
          </div>
        ) : guardians.length === 0 ? (
          <div
            onClick={() => (onAddGuardian ? onAddGuardian() : onNavigateTab("circle"))}
            className="flex flex-col sm:flex-row items-center justify-between p-3.5 rounded-xl bg-surface-container-low/50 dark:bg-surface-container/30 border border-dashed border-primary/20 hover:border-primary/40 transition-colors cursor-pointer text-center sm:text-left gap-2.5"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 dark:bg-primary-container/40 flex items-center justify-center text-primary dark:text-primary-fixed flex-shrink-0">
                <span className="material-symbols-outlined text-[20px]">person_add</span>
              </div>
              <div>
                <p className="text-xs font-bold text-on-surface">No Guardians Added Yet</p>
                <p className="text-[11px] text-on-surface-variant">
                  Add trusted contacts to receive emergency SOS alerts
                </p>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onAddGuardian) onAddGuardian();
                else onNavigateTab("circle");
              }}
              className="px-3 py-1.5 rounded-full bg-primary text-white text-xs font-bold shadow-xs hover:bg-primary/90 transition-colors flex-shrink-0"
            >
              Add Guardian
            </button>
          </div>
        ) : (
          <div className="space-y-2 pt-1">
            {guardians.slice(0, 4).map((g) => {
              const isActive = g.consentStatus === "verified" || g.status === "available" || g.status === "watching";
              const isDeclined = g.consentStatus === "declined";
              const initials = (g.name || "G")
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0].toUpperCase())
                .join("");

              return (
                <div
                  key={g.id}
                  onClick={() => onNavigateTab("circle")}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-surface-container-low/60 dark:bg-surface-container/30 hover:bg-surface-container-low border border-primary/5 hover:border-primary/20 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative flex-shrink-0">
                      {g.avatar ? (
                        <img
                          src={g.avatar}
                          alt={g.name}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-surface-container-lowest"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/15 dark:bg-primary-container/50 text-primary dark:text-primary-fixed font-bold text-xs flex items-center justify-center ring-2 ring-surface-container-lowest">
                          {initials}
                        </div>
                      )}
                      <span
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-surface-container-lowest ${
                          isActive ? "bg-emerald-500" : isDeclined ? "bg-rose-500" : "bg-amber-500"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-on-surface truncate">{g.name}</p>
                        {g.relationship && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-surface-container-high dark:bg-surface-container text-on-surface-variant flex-shrink-0">
                            {g.relationship}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-on-surface-variant truncate">{g.phone}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0 ${
                      isActive
                        ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                        : isDeclined
                        ? "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300"
                        : "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {isActive ? "Verified" : isDeclined ? "Declined" : "Pending"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* BENTO ROW 4: Quick Assist Tools (3 Utility Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Tool 1: Safe Havens Near You */}
        <div className="rounded-xl bg-surface-container-lowest/85 dark:bg-[#1E1329]/85 backdrop-blur-md p-4 flex flex-col justify-between shadow-sm border border-primary/10">
          <div>
            <div className="w-9 h-9 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center text-primary dark:text-primary-fixed mb-2">
              <span className="material-symbols-outlined text-[20px]">local_pharmacy</span>
            </div>
            <h4 className="text-sm font-bold text-on-surface">Safe Havens</h4>
            <p className="text-xs text-on-surface-variant mt-1">
              {nearbyStats.totalCount !== null
                ? `${nearbyStats.totalCount} verified nearby police posts, hospitals & pharmacies found within 5km.`
                : "Find verified police posts, hospitals & 24/7 pharmacies near you."}
            </p>
          </div>
          <button
            onClick={onOpenSafeHavens}
            className="mt-3 w-full py-2 px-3 rounded-full bg-surface-container dark:bg-surface-container-high text-primary dark:text-primary-fixed text-xs font-bold flex items-center justify-center gap-1 hover:bg-surface-container-highest transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">directions</span>
            Explore Safe Havens
          </button>
        </div>

        {/* Tool 2: Fake Call Generator */}
        <div className="rounded-xl bg-surface-container-lowest/85 dark:bg-[#1E1329]/85 backdrop-blur-md p-4 flex flex-col justify-between shadow-sm border border-primary/10">
          <div>
            <div className="w-9 h-9 rounded-full bg-secondary-container/40 flex items-center justify-center text-secondary mb-2">
              <span className="material-symbols-outlined text-[20px]">call</span>
            </div>
            <h4 className="text-sm font-bold text-on-surface">Fake Call Tool</h4>
            <p className="text-xs text-on-surface-variant mt-1">
              Simulate an urgent call from &quot;Office Boss&quot; or &quot;Dad&quot; to safely exit situations.
            </p>
          </div>
          <button
            onClick={onOpenFakeCall}
            className="mt-3 w-full py-2 px-3 rounded-full bg-secondary text-white text-xs font-bold flex items-center justify-center gap-1 shadow-sm active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-[16px]">ring_volume</span>
            Trigger in 5s
          </button>
        </div>

        {/* Tool 3: Discrete Siren / Strobe */}
        <div className="rounded-xl bg-surface-container-lowest/85 dark:bg-[#1E1329]/85 backdrop-blur-md p-4 flex flex-col justify-between shadow-sm border border-primary/10">
          <div>
            <div className="w-9 h-9 rounded-full bg-error-container flex items-center justify-center text-error mb-2">
              <span className="material-symbols-outlined text-[20px]">campaign</span>
            </div>
            <h4 className="text-sm font-bold text-on-surface">Audible Deterrent</h4>
            <p className="text-xs text-on-surface-variant mt-1">
              110dB high-frequency beacon paired with rapid strobe flashlight.
            </p>
          </div>
          <button
            onClick={handleTestSiren}
            className={`mt-3 w-full py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1 transition-all ${
              sirenActive
                ? "bg-error-container text-error animate-bounce"
                : "bg-surface-container-high text-on-surface hover:bg-surface-dim"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {sirenActive ? "warning" : "volume_up"}
            </span>
            {sirenActive ? "Siren Sounding..." : "Test Siren (0.5s)"}
          </button>
        </div>
      </div>

      {/* Persistent Emergency Incident Strip Preview (Resting / Armed State) */}
      <button
        type="button"
        onClick={onOpenSafeHavens}
        className="w-full text-left rounded-xl bg-primary-container text-white p-3.5 flex items-center justify-between shadow-md hover:opacity-95 transition-opacity"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white flex-shrink-0">
            <span className="material-symbols-outlined text-[20px]">security</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold">SaathSure Rapid Response Armed</p>
            <p className="text-[11px] text-on-primary-container/90 truncate">
              {nearbyStats.nearestPolice
                ? `Nearest Police: ${nearbyStats.nearestPolice.name} (${nearbyStats.nearestPolice.distance})`
                : gpsState.status === "denied"
                ? "112 & guardian alerts armed • Enable GPS for nearest police post"
                : "112 & guardian alerts armed • Tap to view nearby Safe Havens"}
            </p>
          </div>
        </div>
        <span className="material-symbols-outlined text-white text-[22px] shrink-0">verified</span>
      </button>
    </div>
  );
}
