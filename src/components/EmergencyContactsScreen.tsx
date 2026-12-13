"use client";

import React, { useState, useEffect } from "react";
import { Guardian } from "@/lib/mock";
import { nativeHaptics } from "@/lib/native";
import { contactsApi } from "@/lib/api";
import { EditGuardianModal } from "./EditGuardianModal";
import { MessageCircle, Copy, Check } from "lucide-react";

export function EmergencyContactsScreen({
  guardians: initialGuardians,
  onAddGuardian,
  onEditGuardian,
  onDeleteGuardian,
}: {
  guardians?: Guardian[];
  onAddGuardian: () => void;
  onEditGuardian?: (guardian: Guardian) => void;
  onDeleteGuardian?: (guardianId: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [contactList, setContactList] = useState<Guardian[]>(initialGuardians || []);
  const [isLoadingContacts, setIsLoadingContacts] = useState<boolean>(!initialGuardians);
  const [editingGuardian, setEditingGuardian] = useState<Guardian | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const toggleDetails = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setExpandedId((prev) => (prev === id ? null : id));
    nativeHaptics.light();
  };

  const togglePermission = async (
    id: string,
    field: "autoCallSos" | "silentMic" | "liveGps",
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    setContactList((prev) =>
      prev.map((g) => (g.id === id ? { ...g, [field]: !g[field] } : g))
    );
    nativeHaptics.light();
  };

  const handleEditGuardian = (guardian: Guardian) => {
    nativeHaptics.light();
    setEditingGuardian(guardian);
  };

  const handleGuardianSaved = (updated: Guardian) => {
    setContactList((prev) =>
      prev.map((g) => (g.id === updated.id ? updated : g))
    );
    if (onEditGuardian) {
      onEditGuardian(updated);
    }
  };

  const handleGuardianDeleted = (deletedId: string) => {
    setContactList((prev) => prev.filter((g) => g.id !== deletedId));
    if (expandedId === deletedId) {
      setExpandedId(null);
    }
    if (onDeleteGuardian) {
      onDeleteGuardian(deletedId);
    }
  };

  const handleWhatsAppInvite = (g: Guardian, e?: React.MouseEvent) => {
    e?.stopPropagation();
    nativeHaptics.medium();
    const token = g.consentToken || g.id;
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const inviteUrl = `${origin}/accept/${token}`;
    const cleanPhone = (g.phone || "").replace(/[^0-9]/g, "");
    const inviteText = `Hi ${g.name}, I have chosen you as my emergency guardian on SaathSure. You will receive live alerts in an emergency. Tap here to accept or decline: ${inviteUrl}`;
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(inviteText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyInvite = async (g: Guardian, e?: React.MouseEvent) => {
    e?.stopPropagation();
    nativeHaptics.light();
    const token = g.consentToken || g.id;
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const inviteUrl = `${origin}/accept/${token}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedId(g.id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      setCopiedId(g.id);
      setTimeout(() => setCopiedId(null), 2500);
    }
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
              Your emergency alert will be dispatched instantly to these individuals. Tap any card to edit details or photo.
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
        <span className="text-xs text-secondary font-semibold">Tap Card to Edit</span>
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
            const isVerified = g.consentStatus === "verified" || g.status === "available" || g.status === "watching";
            const isDeclined = g.consentStatus === "declined";
            const isPending = !isVerified && !isDeclined;

            return (
              <div
                key={g.id}
                onClick={() => handleEditGuardian(g)}
                className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm space-y-3 relative overflow-hidden transition-all duration-200 border border-primary/10 hover:border-primary/40 cursor-pointer active:scale-[0.99] group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative flex-shrink-0">
                      {g.avatar ? (
                        <img
                          src={g.avatar}
                          alt={g.name}
                          className="w-12 h-12 rounded-full object-cover ring-2 ring-surface-container-lowest"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-primary/15 dark:bg-primary-container/50 text-primary dark:text-primary-fixed font-bold text-sm flex items-center justify-center ring-2 ring-surface-container-lowest">
                          {(g.name || "G")
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((p) => p[0].toUpperCase())
                            .join("")}
                        </div>
                      )}
                      <span
                        className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full ring-2 ring-surface-container-lowest ${
                          isVerified ? "bg-emerald-500" : isDeclined ? "bg-rose-500" : "bg-amber-500"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="text-base font-bold text-on-surface truncate group-hover:text-primary transition-colors">
                          {g.name}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-high dark:bg-surface-container text-primary dark:text-primary-fixed text-[11px] font-semibold">
                          {g.relationship}
                        </span>
                      </div>
                      <p className="text-xs text-secondary font-medium">
                        Primary Guardian #{index + 1} • {g.phone}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {isVerified ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Verified
                      </span>
                    ) : isDeclined ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        Declined
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        Pending
                      </span>
                    )}
                    <span className="w-7 h-7 rounded-full bg-surface-container-low dark:bg-surface-container/60 flex items-center justify-center text-primary dark:text-primary-fixed opacity-60 group-hover:opacity-100 transition-opacity">
                      <span className="material-symbols-outlined text-[16px]">edit</span>
                    </span>
                  </div>
                </div>

                {/* Delivery Action Bar for Pending/Declined Guardians */}
                {(isPending || isDeclined) && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 rounded-xl border border-amber-200/80 dark:border-amber-900/40 text-xs"
                  >
                    <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-semibold min-w-0">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
                      <span className="truncate text-[11px]">
                        {isDeclined ? "Invite was declined" : "Invite not yet accepted"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleWhatsAppInvite(g, e)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-[11px] flex items-center gap-1 shadow-sm transition active:scale-95 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 fill-white text-[#25D366]" />
                        Send via WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleCopyInvite(g, e)}
                        className="px-2.5 py-1.5 rounded-lg bg-surface-container-high dark:bg-surface-container hover:bg-surface-container-highest text-on-surface text-[11px] font-bold flex items-center gap-1 transition active:scale-95 border border-primary/10 cursor-pointer"
                      >
                        {copiedId === g.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Telemetry Strip */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-3 bg-surface-container-low/60 dark:bg-surface-container/40 rounded-lg p-2.5 text-on-surface-variant flex-wrap text-xs"
                >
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
                <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={(e) => toggleDetails(g.id, e)}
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
                          onChange={(e) => togglePermission(g.id, "autoCallSos")}
                          className="w-4 h-4 rounded text-primary accent-primary cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between py-1 cursor-pointer">
                        <span className="text-on-surface font-medium">Allow Silent Mic Streaming</span>
                        <input
                          type="checkbox"
                          checked={g.silentMic}
                          onChange={(e) => togglePermission(g.id, "silentMic")}
                          className="w-4 h-4 rounded text-primary accent-primary cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between py-1 cursor-pointer">
                        <span className="text-on-surface font-medium">Continuous Live GPS Track</span>
                        <input
                          type="checkbox"
                          checked={g.liveGps}
                          onChange={(e) => togglePermission(g.id, "liveGps")}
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

      {/* Edit Guardian Modal */}
      <EditGuardianModal
        isOpen={!!editingGuardian}
        guardian={editingGuardian}
        onClose={() => setEditingGuardian(null)}
        onSaved={handleGuardianSaved}
        onDeleted={handleGuardianDeleted}
      />
    </div>
  );
}
