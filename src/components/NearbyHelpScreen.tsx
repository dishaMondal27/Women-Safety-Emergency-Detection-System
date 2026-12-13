"use client";

import React, { useState, useEffect } from "react";
import { SafeHaven } from "@/lib/mock";
import { nativeHaptics } from "@/lib/native";
import { safeHavensApi } from "@/lib/api";

export function NearbyHelpScreen() {
  const [filter, setFilter] = useState<"all" | "pharmacy" | "police" | "metro">("all");
  const [safeHavens, setSafeHavens] = useState<SafeHaven[]>([]);

  useEffect(() => {
    let isMounted = true;
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          safeHavensApi
            .getNearby(pos.coords.latitude, pos.coords.longitude)
            .then((data) => {
              if (isMounted) setSafeHavens(data);
            });
        },
        () => {
          safeHavensApi.getNearby().then((data) => {
            if (isMounted) setSafeHavens(data);
          });
        },
        { timeout: 5000 }
      );
    } else {
      safeHavensApi.getNearby().then((data) => {
        if (isMounted) setSafeHavens(data);
      });
    }

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredHavens = safeHavens.filter((h) => {
    if (filter === "all") return true;
    return h.type === filter;
  });

  return (
    <div className="flex flex-col w-full px-4 py-3 space-y-4">
      {/* Header */}
      <div className="bg-surface-container-low dark:bg-surface-container/60 rounded-2xl p-4 shadow-sm border border-primary/10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-on-surface">Verified Safe Havens</h1>
            <p className="text-xs text-on-surface-variant mt-0.5">
              24/7 lit locations, women helpdesks, and emergency shelters.
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center text-primary dark:text-primary-fixed">
            <span className="material-symbols-outlined text-[24px]">local_pharmacy</span>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1">
          {(["all", "pharmacy", "police", "metro"] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setFilter(cat);
                nativeHaptics.light();
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition-all ${
                filter === cat
                  ? "bg-primary-container text-white shadow-sm"
                  : "bg-surface-container-highest/60 text-on-surface-variant hover:bg-surface-container-highest"
              }`}
            >
              {cat === "all" ? "All Safe Spots" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Map visualizer preview */}
      <div
        className="w-full h-44 rounded-xl relative overflow-hidden bg-cover bg-center shadow-md border border-primary/10"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=700&q=80')",
        }}
      >
        <div className="absolute inset-0 bg-primary/25 backdrop-blur-[1px]" />
        <div className="absolute top-3 left-3 bg-surface-container-lowest/90 dark:bg-[#1E1329]/90 backdrop-blur-md px-3 py-1 rounded-full shadow-md flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-bold text-primary dark:text-primary-fixed">
            {filteredHavens.length} Verified Safe {filteredHavens.length === 1 ? "Spot" : "Spots"} nearby
          </span>
        </div>
      </div>

      {/* Haven Cards */}
      <div className="space-y-3">
        {filteredHavens.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-6 text-center space-y-1 border border-primary/10">
            <p className="text-sm font-bold text-on-surface">No Safe Spots Found</p>
            <p className="text-xs text-on-surface-variant">
              Try switching filters or enabling location permissions to discover nearby shelters and police desks.
            </p>
          </div>
        ) : (
          filteredHavens.map((h) => (
          <div
            key={h.id}
            className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center text-primary dark:text-primary-fixed flex-shrink-0">
                  <span className="material-symbols-outlined text-[20px]">
                    {h.type === "police"
                      ? "local_police"
                      : h.type === "pharmacy"
                      ? "local_pharmacy"
                      : h.type === "hospital"
                      ? "local_hospital"
                      : "subway"}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-on-surface">{h.name}</h3>
                  <p className="text-[11px] text-on-surface-variant">{h.address}</p>
                </div>
              </div>
              <span className="text-xs font-bold text-primary dark:text-primary-fixed bg-surface-container px-2 py-0.5 rounded-full flex-shrink-0">
                {h.distance}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                  24/7 Open
                </span>
                <span className="text-[10px] text-secondary font-semibold">
                  SaathSure Verified
                </span>
              </div>
              <a
                href={`https://maps.google.com/?q=${h.lat},${h.lng}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-primary dark:text-primary-fixed hover:underline flex items-center gap-0.5"
              >
                Directions <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
            </div>
          </div>
          ))
        )}
      </div>
    </div>
  );
}
