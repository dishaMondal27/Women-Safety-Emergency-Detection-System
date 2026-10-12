"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  ShieldAlert,
  MapPin,
  Clock,
  Radio,
  Share2,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Copy,
  Check,
  Compass,
  Battery,
  Navigation,
  ShieldCheck,
  Building2,
  Crosshair,
} from "lucide-react";
import { nativeLocation, nativeStorage, nativeHaptics } from "@/lib/native";

interface LiveLocationScreenProps {
  onStopSharing?: () => void;
}

interface NearbyPlace {
  id: string;
  name: string;
  type: "police" | "hospital" | "safe_zone";
  distance: string;
  distanceMeters: number;
  x: number; // percentage in mock map
  y: number;
  address: string;
  phone: string;
}

const NEARBY_PLACES: NearbyPlace[] = [
  {
    id: "p-1",
    name: "Durgapur City Police Station",
    type: "police",
    distance: "1.2 km",
    distanceMeters: 1200,
    x: 75,
    y: 22,
    address: "Bidhannagar Main Rd, Durgapur",
    phone: "112 / 0343-2545555",
  },
  {
    id: "p-2",
    name: "Mission Hospital & Trauma Care",
    type: "hospital",
    distance: "800 m",
    distanceMeters: 800,
    x: 82,
    y: 72,
    address: "Sector 2C, Imambara Road",
    phone: "108 / 0343-2531000",
  },
  {
    id: "p-3",
    name: "SaathSure Safe Zone Hub (Metro)",
    type: "safe_zone",
    distance: "500 m",
    distanceMeters: 500,
    x: 22,
    y: 68,
    address: "Bani Pur Commercial Plaza",
    phone: "Staffed 24/7 with Verified Personnel",
  },
];

export function LiveLocationScreen({ onStopSharing }: LiveLocationScreenProps) {
  const [isSharing, setIsSharing] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(755); // start around 12m 35s
  const [remainingMinutes, setRemainingMinutes] = useState(1440); // 24 hours default
  const [currentCoords, setCurrentCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
    batteryLevel: number;
    address: string;
  }>({
    latitude: 23.5204,
    longitude: 87.3119,
    accuracy: 3.5,
    batteryLevel: 86,
    address: "Bani Pur, Durgapur, West Bengal India - 713212",
  });

  const [shareUrl, setShareUrl] = useState<string>("");
  const [shareToken, setShareToken] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [selectedPin, setSelectedPin] = useState<NearbyPlace | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string>("Just now");

  // Timer counter
  useEffect(() => {
    if (!isSharing) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isSharing]);

  // Format HH:MM:SS
  const formatTimer = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return [
      hrs.toString().padStart(2, "0"),
      mins.toString().padStart(2, "0"),
      secs.toString().padStart(2, "0"),
    ].join(":");
  };

  // Generate / Retrieve Share Link on mount
  useEffect(() => {
    let isMounted = true;

    async function initShareLink() {
      try {
        const token = localStorage.getItem("saathsure_token") || "mock-token";
        const res = await fetch("/api/location/share", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ expiresInHours: 24 }),
        });
        const data = await res.json();
        if (isMounted && data.success && data.data?.shareUrl) {
          setShareUrl(data.data.shareUrl);
          setShareToken(data.data.token);
        } else if (isMounted) {
          // fallback
          setShareUrl("/share/demo-token-saathsure-safety");
          setShareToken("demo-token-saathsure-safety");
        }
      } catch (err) {
        if (isMounted) {
          setShareUrl("/share/demo-token-saathsure-safety");
          setShareToken("demo-token-saathsure-safety");
        }
      }
    }

    initShareLink();

    // Start Native / Background Geolocation continuous tracking & telemetry push
    let watcherId: string | null = null;
    (async () => {
      try {
        watcherId = await nativeLocation.startBackgroundTracking(
          async (pos) => {
            if (!isMounted) return;
            const lat = pos.latitude;
            const lng = pos.longitude;
            const acc = pos.accuracy || 4;

            setCurrentCoords((prev) => ({
              ...prev,
              latitude: lat,
              longitude: lng,
              accuracy: acc,
            }));

            // Push to backend PATCH /api/location/update
            try {
              const token = (await nativeStorage.get("saathsure_token")) || "mock-token";
              await fetch("/api/location/update", {
                method: "PATCH",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  latitude: lat,
                  longitude: lng,
                  accuracy: acc,
                  address: "Bani Pur, Durgapur, West Bengal India - 713212",
                  batteryLevel: 86,
                  speed: pos.speed || 0,
                }),
              });
              if (isMounted) {
                setLastSyncTime(
                  new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })
                );
              }
            } catch {}
          },
          "SaathSure Live Sharing Active",
          "Distress circle can see your live location with screen locked"
        );
      } catch (err) {
        console.warn("Background tracking error", err);
      }
    })();

    return () => {
      isMounted = false;
      if (watcherId) {
        nativeLocation.stopBackgroundTracking(watcherId);
      }
    };
  }, []);

  const handleCopyLink = () => {
    const fullUrl = `${window.location.origin}${shareUrl}`;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleStopSharing = async () => {
    setIsStopping(true);
    try {
      const token = localStorage.getItem("saathsure_token") || "mock-token";
      await fetch("/api/location/share", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ token: shareToken }),
      });
    } catch (err) {
      console.error(err);
    }
    setIsSharing(false);
    setIsStopping(false);
    if (onStopSharing) {
      onStopSharing();
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-140px)] min-h-[580px] rounded-3xl overflow-hidden bg-[#FAF6FD] dark:bg-[#150F20] border border-[#EADDF5] dark:border-[#38264F] flex flex-col justify-between shadow-2xl">
      {/* ================= MAP CANVAS BACKGROUND ================= */}
      <div className="absolute inset-0 z-0 bg-[#E6DEFB] dark:bg-[#1C132B] overflow-hidden select-none">
        {/* Stylized Vector Grid Lines */}
        <div
          className="absolute inset-0 opacity-[0.25] dark:opacity-[0.18]"
          style={{
            backgroundImage: `radial-gradient(#5B2A86 1px, transparent 1px), radial-gradient(#5B2A86 1px, transparent 1px)`,
            backgroundSize: "28px 28px",
            backgroundPosition: "0 0, 14px 14px",
          }}
        />

        {/* Realistic Street & Route SVG Overlay */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none stroke-current opacity-30 dark:opacity-20 text-[#5B2A86] dark:text-[#B15CBE]">
          <path
            d="M-50,180 C120,160 220,290 450,260"
            fill="transparent"
            strokeWidth="16"
            className="text-white dark:text-[#2E2045]"
          />
          <path
            d="M-50,180 C120,160 220,290 450,260"
            fill="transparent"
            strokeWidth="8"
            className="text-[#D4C3EE] dark:text-[#3E295C]"
          />
          <path
            d="M190,-40 C180,180 260,340 310,650"
            fill="transparent"
            strokeWidth="12"
            className="text-white dark:text-[#2E2045]"
          />
          <path
            d="M190,-40 C180,180 260,340 310,650"
            fill="transparent"
            strokeWidth="6"
            className="text-[#D4C3EE] dark:text-[#3E295C]"
          />
          {/* Active Navigation Trace */}
          <path
            d="M130,340 Q180,310 200,280 T260,240"
            fill="transparent"
            stroke="#5B2A86"
            strokeWidth="4"
            strokeDasharray="6 6"
            className="dark:stroke-[#DC96E6] animate-pulse"
          />
        </svg>

        {/* User Pulsing Radar Rings */}
        <div className="absolute top-[48%] left-[50%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="w-72 h-72 rounded-full border-2 border-[#5B2A86]/20 dark:border-[#B15CBE]/20 animate-ping duration-1000" />
          <div className="absolute inset-0 m-auto w-48 h-48 rounded-full border border-[#5B2A86]/30 dark:border-[#B15CBE]/30 animate-pulse" />
          <div className="absolute inset-0 m-auto w-28 h-28 rounded-full bg-[#5B2A86]/10 dark:bg-[#B15CBE]/15" />
        </div>

        {/* User Central Location Pin */}
        <div className="absolute top-[48%] left-[50%] -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
          <div className="relative">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#5B2A86] to-[#B15CBE] p-1 shadow-glow flex items-center justify-center text-white ring-4 ring-white dark:ring-[#2B2140]">
              <div className="w-full h-full rounded-full bg-[#5B2A86] flex items-center justify-center font-black text-sm">
                D
              </div>
            </div>
            {/* Live Beacon */}
            <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-[#2B2140] flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-white animate-ping" />
            </span>
          </div>
          <div className="mt-2 px-3 py-1 rounded-full bg-[#2B2140]/90 dark:bg-black/90 backdrop-blur-md text-white text-[11px] font-bold shadow-lg flex items-center space-x-1 border border-white/20">
            <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
            <span>You (Live GPS)</span>
          </div>
        </div>

        {/* ================= NEARBY PINS ================= */}
        {NEARBY_PLACES.map((place) => {
          const isSelected = selectedPin?.id === place.id;
          return (
            <div
              key={place.id}
              onClick={() => setSelectedPin(place)}
              style={{ top: `${place.y}%`, left: `${place.x}%` }}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-200 hover:scale-110 active:scale-95"
            >
              <div
                className={`px-3 py-1.5 rounded-2xl shadow-xl backdrop-blur-md border flex items-center space-x-1.5 text-xs font-black transition-all ${
                  isSelected
                    ? "ring-2 ring-offset-2 ring-[#5B2A86] scale-105"
                    : ""
                } ${
                  place.type === "police"
                    ? "bg-blue-600 text-white border-blue-400 shadow-blue-500/30"
                    : place.type === "hospital"
                    ? "bg-rose-600 text-white border-rose-400 shadow-rose-500/30"
                    : "bg-emerald-600 text-white border-emerald-400 shadow-emerald-500/30"
                }`}
              >
                {place.type === "police" && <ShieldAlert className="w-3.5 h-3.5" />}
                {place.type === "hospital" && <Building2 className="w-3.5 h-3.5" />}
                {place.type === "safe_zone" && <ShieldCheck className="w-3.5 h-3.5" />}
                <span>
                  {place.type === "police" ? "Police" : place.type === "hospital" ? "Hospital" : "Safe Zone"}
                </span>
                <span className="bg-black/25 px-1.5 py-0.5 rounded-md text-[10px] font-bold">
                  {place.distance}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ================= TOP CARD: SHARING LIVE LOCATION ================= */}
      <div className="relative z-30 m-4 p-4 rounded-3xl bg-white/95 dark:bg-[#1E1428]/95 backdrop-blur-md border border-[#EADDF5] dark:border-[#3E2954] shadow-xl text-[#2B2140] dark:text-white space-y-3 animate-in fade-in slide-in-from-top-4 duration-300">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <span className="relative flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500" />
            </span>
            <div>
              <h2 className="text-sm font-black tracking-tight text-[#5B2A86] dark:text-[#EADDF5] flex items-center space-x-1.5">
                <span>Sharing live location</span>
              </h2>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Telemetry stream synchronized in real-time
              </p>
            </div>
          </div>

          {/* Live Timer Pill */}
          <div className="px-3 py-1.5 rounded-2xl bg-red-50 dark:bg-rose-950/60 border border-red-200 dark:border-rose-900 text-red-600 dark:text-rose-300 flex items-center space-x-1.5 shadow-sm">
            <Clock className="w-3.5 h-3.5 text-red-500 animate-spin duration-3000" />
            <span className="font-mono font-black text-xs tracking-wider">
              {formatTimer(elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* Share Link Drawer / Actions */}
        <div className="flex items-center justify-between pt-1 border-t border-[#F3EAFB] dark:border-[#2D1D40] text-xs">
          <div className="flex items-center space-x-2 truncate pr-2">
            <Share2 className="w-3.5 h-3.5 text-[#5B2A86] dark:text-[#DC96E6] flex-shrink-0" />
            <span className="text-[11px] font-medium text-[#73648B] dark:text-[#A798C0] truncate">
              Public Link: {shareUrl ? `${typeof window !== "undefined" ? window.location.origin : ""}${shareUrl}` : "Generating..."}
            </span>
          </div>
          <div className="flex items-center space-x-1.5 flex-shrink-0">
            <button
              onClick={handleCopyLink}
              className="px-2.5 py-1 rounded-xl bg-[#F3EAFB] dark:bg-[#2F1F45] text-[#5B2A86] dark:text-[#DC96E6] font-bold text-[11px] hover:bg-[#EADDF5] transition flex items-center space-x-1"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
            {shareUrl && (
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="p-1 rounded-xl bg-[#F3EAFB] dark:bg-[#2F1F45] text-[#5B2A86] dark:text-[#DC96E6] hover:bg-[#EADDF5] transition"
                title="Open Public Viewer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* ================= SELECTED PIN DETAIL MODAL (IF CLICKED) ================= */}
      {selectedPin && (
        <div className="relative z-30 mx-4 p-3.5 rounded-2xl bg-white/95 dark:bg-[#1E1428]/95 backdrop-blur-md border border-[#EADDF5] dark:border-[#3E2954] shadow-xl text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-black text-[#5B2A86] dark:text-white flex items-center space-x-1.5">
              <span>{selectedPin.name}</span>
            </span>
            <button
              onClick={() => setSelectedPin(null)}
              className="text-[#73648B] dark:text-[#A798C0] hover:text-black dark:hover:text-white font-bold"
            >
              ✕
            </button>
          </div>
          <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">{selectedPin.address}</p>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {selectedPin.phone}
            </span>
            <a
              href={`tel:${selectedPin.phone.split("/")[0].trim()}`}
              className="px-2.5 py-1 rounded-xl bg-[#5B2A86] text-white font-bold text-[10px] hover:bg-[#431C64]"
            >
              Call Station
            </a>
          </div>
        </div>
      )}

      {/* ================= BOTTOM BAR: CURRENT ADDRESS & STOP SHARING ================= */}
      <div className="relative z-30 m-4 space-y-3">
        {/* Current Address Card */}
        <div className="p-4 rounded-3xl bg-white/95 dark:bg-[#1E1428]/95 backdrop-blur-md border border-[#EADDF5] dark:border-[#3E2954] shadow-2xl text-[#2B2140] dark:text-white">
          <div className="flex items-start space-x-3.5">
            <div className="w-10 h-10 rounded-2xl bg-[#5B2A86]/10 dark:bg-[#5B2A86]/30 flex items-center justify-center text-[#5B2A86] dark:text-[#DC96E6] flex-shrink-0 mt-0.5">
              <MapPin className="w-5 h-5 text-[#5B2A86] dark:text-[#DC96E6]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#73648B] dark:text-[#A798C0]">
                  Current Location
                </span>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
                  <Compass className="w-3 h-3" />
                  <span>GPS Precision: 3.5m</span>
                </span>
              </div>
              <h3 className="text-sm font-black text-[#2B2140] dark:text-white truncate mt-0.5">
                {currentCoords.address}
              </h3>
              <div className="flex items-center space-x-3 text-[11px] text-[#73648B] dark:text-[#A798C0] mt-1 font-medium">
                <span>Lat: {currentCoords.latitude.toFixed(4)}°N</span>
                <span>Long: {currentCoords.longitude.toFixed(4)}°E</span>
                <span className="text-emerald-600 font-bold">• Synced {lastSyncTime}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Pinned Red Stop Sharing Button */}
        <button
          onClick={handleStopSharing}
          disabled={isStopping || !isSharing}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-sm tracking-wide shadow-glow transition active:scale-[0.98] flex items-center justify-center space-x-2"
        >
          <div className="w-3 h-3 rounded-full bg-white animate-pulse" />
          <span>{isStopping ? "Stopping Share Stream..." : "Stop Sharing"}</span>
        </button>
      </div>
    </div>
  );
}
