"use client";

import React, { useState, useEffect } from "react";
import { Guardian } from "@/lib/mock";
import { nativeHaptics } from "@/lib/native";
import { contactsApi } from "@/lib/api";

export function EmergencyContactsScreen({
  guardians: initialGuardians,
  onAddGuardian,
  onEditGuardian,
}: {
  guardians?: Guardian[];
  onAddGuardian: () => void;
  onEditGuardian?: (guardian: Guardian) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [contactList, setContactList] = useState<Guardian[]>(initialGuardians || []);
  const [isLoadingContacts, setIsLoadingContacts] = useState<boolean>(!initialGuardians);

  useEffect(() => {
    if (initialGuardians !== undefined) {
      setContactList(initialGuardians);
      setIsLoadingContacts(false);
      return;
    }
    let isMounted = true;
    setIsLoadingContacts(true);
    contactsApi.getAll().then((data) => {
      if (isMounted) {
        setContactList(data);
        setIsLoadingContacts(false);
      }
    }).catch(() => {
      if (isMounted) {
        setContactList([]);
        setIsLoadingContacts(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [initialGuardians]);

  const toggleDetails = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
    nativeHaptics.light();
  };

  const togglePermission = async (id: string, field: "autoCallSos" | "silentMic" | "liveGps") => {
    setContactList((prev) =>
      prev.map((g) => (g.id === id ? { ...g, [field]: !g[field] } : g))
    );
    nativeHaptics.light();
  };

  return (
    <div className="flex flex-col w-full px-4 py-3 space-y-4">
      {/* Header Banner Section with reassuring micro-stats */}
      <div className="relative overflow-hidden rounded-2xl bg-surface-container-low dark:bg-surface-container/60 p-4 shadow-sm border border-primary/10">
        <div className="flex items-start justify-between">
          <div className="space-y-1 max-w-[80%]">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-high dark:bg-surface-container text-primary dark:text-primary-fixed">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-bold">Active Network Protection</span>
            </div>
            <h1 className="text-xl font-bold text-on-surface">
              My Trusted Circle ({contactList.length})
            </h1>
            <p className="text-xs text-on-surface-variant">
              Your emergency alert will be dispatched instantly to these individuals.
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center text-primary dark:text-primary-fixed">
            <span className="material-symbols-outlined text-[24px]">diversity_1</span>
          </div>
        </div>

        {/* Quick Stats Bento Row */}
        <div className="grid grid-cols-3 gap-2 mt-4 pt-1">
          <div className="bg-surface-container-lowest/80 dark:bg-[#1E1329]/80 backdrop-blur rounded-lg p-2.5 flex flex-col items-center justify-center text-center shadow-sm">
            <span className="text-base font-bold text-primary dark:text-primary-fixed">100%</span>
            <span className="text-[10px] text-on-surface-variant">Coverage</span>
          </div>
          <div className="bg-surface-container-lowest/80 dark:bg-[#1E1329]/80 backdrop-blur rounded-lg p-2.5 flex flex-col items-center justify-center text-center shadow-sm">
            <span className="text-base font-bold text-primary dark:text-primary-fixed">&lt;3s</span>
            <span className="text-[10px] text-on-surface-variant">Relay Speed</span>
          </div>
          <div className="bg-surface-container-lowest/80 dark:bg-[#1E1329]/80 backdrop-blur rounded-lg p-2.5 flex flex-col items-center justify-center text-center shadow-sm">
            <span className="text-base font-bold text-secondary">24/7</span>
            <span className="text-[10px] text-on-surface-variant">Pro Escort</span>
          </div>
        </div>
      </div>

      {/* Primary Action: Add Guardian */}
      <button
        onClick={onAddGuardian}
        className="w-full h-12 py-3 px-4 rounded-full bg-primary-container text-white flex items-center justify-center gap-2 text-sm font-bold shadow-md hover:bg-primary active:scale-[0.99] transition-all"
      >
        <span className="material-symbols-outlined text-[20px] text-secondary-container">
          person_add
        </span>
        <span>Add New Guardian</span>
      </button>

      {/* Section Label */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
          Priority Emergency Network
        </span>
        <span className="text-xs text-secondary font-semibold">Priority Ranked</span>
      </div>

      {/* Guardian Cards Stack */}
      <div className="space-y-3">
        {isLoadingContacts ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm space-y-3 border border-primary/10"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-surface-container-high dark:bg-surface-container" />
                  <div className="space-y-2 flex-1">
                    <div className="w-24 h-4 rounded bg-surface-container-high dark:bg-surface-container" />
                    <div className="w-36 h-3 rounded bg-surface-container-high/60 dark:bg-surface-container/60" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : contactList.length === 0 ? (
          <div className="rounded-xl bg-surface-container-lowest dark:bg-[#1E1329] p-8 text-center border border-dashed border-primary/20 space-y-3">
            <div className="w-14 h-14 rounded-full bg-surface-container-high dark:bg-surface-container text-primary dark:text-primary-fixed flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[30px]">group_add</span>
            </div>
            <div>
              <h3 className="text-base font-bold text-on-surface">No Emergency Contacts Yet</h3>
              <p className="text-xs text-on-surface-variant max-w-xs mx-auto mt-1">
                Your emergency circle is currently empty. Add your first trusted guardian above to enable real-time alert dispatch.
              </p>
            </div>
          </div>
        ) : (
          contactList.map((g, index) => {
            const isExpanded = expandedId === g.id;
            const isAvailable = g.status === "available" || g.status === "watching";
            return (
              <div
                key={g.id}
                className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm space-y-3 relative overflow-hidden transition-all duration-200 border border-primary/10"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative flex-shrink-0">
                      <img
                        src={g.avatar}
                        alt={g.name}
                        className="w-12 h-12 rounded-full object-cover ring-2 ring-surface-container-lowest"
                      />
                      <span
                        className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full ring-2 ring-surface-container-lowest ${
                          isAvailable ? "bg-emerald-500" : "bg-zinc-400"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="text-base font-bold text-on-surface truncate">{g.name}</h2>
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-high dark:bg-surface-container text-primary dark:text-primary-fixed text-[11px] font-semibold">
                          {g.relationship}
                        </span>
                      </div>
                      <p className="text-xs text-secondary font-medium">
                        Primary Guardian #{index + 1} • {g.phone}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                      isAvailable
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                        : "bg-surface-container-high text-on-surface-variant"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isAvailable ? "bg-emerald-500" : "bg-zinc-400"
                      }`}
                    />{" "}
                    {isAvailable ? "Available" : "Pending"}
                  </span>
                </div>

                {/* Telemetry Strip */}
                <div className="flex items-center gap-3 bg-surface-container-low/60 dark:bg-surface-container/40 rounded-lg p-2.5 text-on-surface-variant flex-wrap text-xs">
                  <div className="flex items-center gap-1 text-primary dark:text-primary-fixed font-semibold">
                    <span className="material-symbols-outlined text-[16px]">battery_charging_full</span>
                    <span>{g.battery}%</span>
                  </div>
                  <span className="text-outline-variant">•</span>
                  <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">location_on</span>
                    <span>{g.distance}</span>
                  </div>
                  <span className="text-outline-variant">•</span>
                  <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">videocam</span>
                    <span className="truncate">Live stream ready</span>
                  </div>
                </div>

                {/* Permissions Accordion Trigger */}
                <div className="pt-1">
                  <button
                    onClick={() => toggleDetails(g.id)}
                    className="w-full flex items-center justify-between py-1 text-primary dark:text-primary-fixed text-xs font-bold"
                  >
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">tune</span>
                      Emergency Permissions (3 configured)
                    </span>
                    <span
                      className={`material-symbols-outlined text-[18px] transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    >
                      expand_more
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="mt-2 pt-2 space-y-2 border-t border-primary/10 bg-surface-container-low/40 dark:bg-surface-container/30 p-3 rounded-lg text-xs">
                      <label className="flex items-center justify-between py-1 cursor-pointer">
                        <span className="text-on-surface font-medium">Auto-call on SOS trigger</span>
                        <input
                          type="checkbox"
                          checked={g.autoCallSos}
                          onChange={() => togglePermission(g.id, "autoCallSos")}
                          className="w-4 h-4 rounded text-primary accent-primary cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between py-1 cursor-pointer">
                        <span className="text-on-surface font-medium">Allow Silent Mic Streaming</span>
                        <input
                          type="checkbox"
                          checked={g.silentMic}
                          onChange={() => togglePermission(g.id, "silentMic")}
                          className="w-4 h-4 rounded text-primary accent-primary cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between py-1 cursor-pointer">
                        <span className="text-on-surface font-medium">Continuous Live GPS Track</span>
                        <input
                          type="checkbox"
                          checked={g.liveGps}
                          onChange={() => togglePermission(g.id, "liveGps")}
                          className="w-4 h-4 rounded text-primary accent-primary cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
