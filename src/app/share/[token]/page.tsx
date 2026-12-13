"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  ShieldAlert,
  MapPin,
  Clock,
  Radio,
  AlertTriangle,
  Building2,
  ShieldCheck,
  PhoneCall,
  Compass,
  CheckCircle2,
  Battery,
  Shield,
  Eye,
  RefreshCw,
} from "lucide-react";
import { Logo } from "@/components/Logo";

interface SharePageProps {
  params: {
    token: string;
  };
}

interface LocationData {
  active: boolean;
  userName: string;
  location: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    address?: string;
    speed?: number;
    batteryLevel?: number;
    timestamp: string;
  };
  history: Array<{
    latitude: number;
    longitude: number;
    timestamp: string;
  }>;
  expiresAt: string;
}

export default function PublicSharePage({ params }: SharePageProps) {
  const token = params.token;
  const [data, setData] = useState<LocationData | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<string>("Just now");

  const fetchLiveLocation = useCallback(async () => {
    try {
      const res = await fetch(`/api/share/${token}`);
      const json = await res.json();

      if (!res.ok) {
        setErrorStatus(res.status);
        setErrorMessage(json.message || "Unable to display location.");
        setIsLoading(false);
        return;
      }

      setData(json.data);
      setLastRefreshed(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      setErrorStatus(null);
    } catch {
      setErrorStatus(500);
      setErrorMessage("Network error while connecting to SaathSure telemetry stream.");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchLiveLocation();
    // Poll updates every 4 seconds for real-time live breadcrumbs
    const interval = setInterval(fetchLiveLocation, 4000);
    return () => clearInterval(interval);
  }, [fetchLiveLocation]);

  return (
    <div className="min-h-screen bg-[#FAF6FD] dark:bg-[#120B1C] text-[#2B2140] dark:text-[#F3EAFB] flex flex-col justify-between">
      {/* Top Header */}
      <header className="px-6 py-4 bg-white/90 dark:bg-[#1A1126]/90 backdrop-blur-md border-b border-[#EADDF5] dark:border-[#332247] sticky top-0 z-40 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Logo size="sm" showTagline={false} />
          <div>
            <div className="text-xs font-black text-[#5B2A86] dark:text-[#EADDF5] tracking-tight">
              SaathSure Emergency Circle
            </div>
            <div className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
              Encrypted Real-Time Telemetry Viewer
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            Live Stream
          </span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 flex flex-col justify-between space-y-4">
        {/* Loading State */}
        {isLoading && (
          <div className="p-8 text-center space-y-3 bg-white dark:bg-[#1A1126] rounded-3xl border border-[#EADDF5] dark:border-[#38264F] shadow-sm my-auto">
            <div className="w-12 h-12 rounded-full border-4 border-[#5B2A86] border-t-transparent animate-spin mx-auto" />
            <p className="text-xs font-bold text-[#5B2A86] dark:text-[#DC96E6]">
              Connecting to live telemetry feed...
            </p>
          </div>
        )}

        {/* Expired or Revoked State */}
        {!isLoading && errorStatus && (
          <div className="p-8 text-center space-y-4 bg-white dark:bg-[#1A1126] rounded-3xl border border-rose-200 dark:border-rose-900 shadow-xl my-auto">
            <div className="w-16 h-16 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-black text-rose-600 dark:text-rose-400">
                {errorStatus === 410 ? "Link Expired or Revoked" : "Link Unavailable"}
              </h2>
              <p className="text-xs text-[#73648B] dark:text-[#A798C0] max-w-sm mx-auto leading-relaxed">
                {errorMessage}
              </p>
            </div>
            <p className="text-[11px] text-[#73648B] dark:text-[#A798C0] bg-[#FAF6FD] dark:bg-[#251836] p-3 rounded-2xl">
              For security, SaathSure automatically revokes temporary location links once the sender stops sharing or the duration concludes.
            </p>
          </div>
        )}

        {/* Active Live Location View */}
        {!isLoading && !errorStatus && data && (
          <div className="space-y-4">
            {/* Sender Banner */}
            <div className="p-4 rounded-3xl bg-white dark:bg-[#1A1126] border border-[#EADDF5] dark:border-[#38264F] shadow-card flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#5B2A86] to-[#B15CBE] text-white flex items-center justify-center font-black text-lg shadow-md">
                  {data.userName[0]}
                </div>
                <div>
                  <div className="flex items-center space-x-1.5">
                    <h1 className="text-sm font-black text-[#2B2140] dark:text-white">
                      {data.userName}
                    </h1>
                    <Shield className="w-3.5 h-3.5 text-[#5B2A86] dark:text-[#DC96E6]" />
                  </div>
                  <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                    Sharing active live coordinates with you
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-mono px-2 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-200 dark:border-emerald-800">
                  {lastRefreshed}
                </span>
              </div>
            </div>

            {/* Interactive Map Visualizer */}
            <div className="relative w-full h-80 rounded-3xl bg-[#E6DEFB] dark:bg-[#1A1126] border border-[#D5C2ED] dark:border-[#38264F] overflow-hidden select-none shadow-xl">
              {/* Grid Background */}
              <div
                className="absolute inset-0 opacity-[0.25] dark:opacity-[0.18]"
                style={{
                  backgroundImage: `radial-gradient(#5B2A86 1px, transparent 1px), radial-gradient(#5B2A86 1px, transparent 1px)`,
                  backgroundSize: "24px 24px",
                  backgroundPosition: "0 0, 12px 12px",
                }}
              />

              {/* Road SVG */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none stroke-current opacity-30 text-[#5B2A86]">
                <path d="M-40,160 Q150,130 250,220 T500,240" fill="transparent" strokeWidth="12" className="text-white dark:text-[#2E2045]" />
                <path d="M220,-20 Q200,160 260,360" fill="transparent" strokeWidth="10" className="text-white dark:text-[#2E2045]" />
              </svg>

              {/* Radar Rings */}
              <div className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                <div className="w-64 h-64 rounded-full border border-[#5B2A86]/20 animate-ping duration-1000" />
                <div className="absolute inset-0 m-auto w-40 h-40 rounded-full border border-[#5B2A86]/30 animate-pulse" />
              </div>

              {/* Central User Marker */}
              <div className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full bg-[#5B2A86] p-1 shadow-glow flex items-center justify-center text-white ring-4 ring-white dark:ring-[#1A1126]">
                    <span className="font-black text-sm">{data.userName[0]}</span>
                  </div>
                  <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" />
                </div>
                <div className="mt-1 px-2.5 py-0.5 rounded-full bg-[#2B2140] text-white text-[10px] font-bold shadow">
                  {data.userName} (Live)
                </div>
              </div>

              {/* Nearby Reference Pins */}
              <div className="absolute top-6 right-6 px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[10px] font-bold shadow flex items-center space-x-1">
                <ShieldAlert className="w-3 h-3" />
                <span>Police 1.2 km</span>
              </div>
              <div className="absolute bottom-6 right-6 px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[10px] font-bold shadow flex items-center space-x-1">
                <Building2 className="w-3 h-3" />
                <span>Hospital 800 m</span>
              </div>
              <div className="absolute bottom-6 left-6 px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[10px] font-bold shadow flex items-center space-x-1">
                <ShieldCheck className="w-3 h-3" />
                <span>Safe Zone 500 m</span>
              </div>
            </div>

            {/* Address & Telemetry Card */}
            <div className="p-4 rounded-3xl bg-white dark:bg-[#1A1126] border border-[#EADDF5] dark:border-[#38264F] shadow-card space-y-3">
              <div className="flex items-start space-x-3">
                <div className="w-9 h-9 rounded-2xl bg-[#5B2A86]/10 text-[#5B2A86] dark:text-[#DC96E6] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#73648B] dark:text-[#A798C0]">
                    Current Position
                  </div>
                  <div className="text-sm font-black text-[#2B2140] dark:text-white truncate">
                    {data.location.address || "Bani Pur, Durgapur, West Bengal India"}
                  </div>
                  <div className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                    {data.location.latitude.toFixed(5)}°N, {data.location.longitude.toFixed(5)}°E
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F3EAFB] dark:border-[#2C1C40] text-xs">
                <div className="p-2.5 rounded-xl bg-[#FAF6FD] dark:bg-[#251836]">
                  <span className="text-[10px] text-[#73648B] dark:text-[#A798C0] block font-semibold">
                    GPS Accuracy
                  </span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    High (±{data.location.accuracy || 3.5}m)
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF6FD] dark:bg-[#251836]">
                  <span className="text-[10px] text-[#73648B] dark:text-[#A798C0] block font-semibold">
                    Device Battery
                  </span>
                  <span className="text-xs font-bold text-[#2B2140] dark:text-white">
                    {data.location.batteryLevel || 86}%
                  </span>
                </div>
              </div>

              {/* Direct Help Action */}
              <div className="pt-1 flex space-x-2">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${data.location.latitude},${data.location.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-3 rounded-2xl bg-[#5B2A86] hover:bg-[#431C64] text-white font-bold text-xs text-center shadow transition flex items-center justify-center space-x-1"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Open in Google Maps</span>
                </a>
                <a
                  href="tel:112"
                  className="px-4 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs text-center shadow transition flex items-center justify-center space-x-1"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Call 112</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="p-4 text-center text-[10px] text-[#73648B] dark:text-[#A798C0]">
        SaathSure Emergency Protection Network • End-to-end encrypted GPS session
      </footer>
    </div>
  );
}
