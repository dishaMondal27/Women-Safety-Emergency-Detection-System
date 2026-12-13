"use client";

import React, { useState, useEffect } from "react";
import { nativeHaptics } from "@/lib/native";

interface ResponderData {
  alertId?: string;
  eventId?: string;
  userName: string;
  userPhone: string;
  emergencyPhone: string;
  status: string;
  lastUpdated: string;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
    accuracy?: number;
  };
  responses: Array<{
    id?: string;
    contactName: string;
    statusText: string;
    createdAt?: string;
  }>;
}

export default function ResponderPage({ params }: { params: { token: string } }) {
  const token = params.token;
  const [data, setData] = useState<ResponderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [acknowledged, setAcknowledged] = useState(false);
  const [statusInput, setStatusInput] = useState("");
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [expired, setExpired] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acknowledging, setAcknowledging] = useState(false);

  useEffect(() => {
    // If preview token
    if (token === "demo") {
      setData({
        alertId: "alert-demo-99",
        userName: "Ananya Sharma",
        userPhone: "+91 98765 00000",
        emergencyPhone: "112",
        status: "ACTIVE_BROADCAST",
        lastUpdated: "Just now",
        location: {
          latitude: 28.6328,
          longitude: 77.2197,
          address: "Inner Circle, Connaught Place, New Delhi",
          accuracy: 4,
        },
        responses: [
          {
            contactName: "Priya Sharma (Sister)",
            statusText: "En route, 5 mins away via auto",
            createdAt: "2m ago",
          },
        ],
      });
      setLoading(false);
      return;
    }

    fetch(`/api/respond/${token}`)
      .then((res) => {
        if (res.status === 410 || res.status === 404) {
          setExpired(true);
          setData(null);
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (!json) return;
        if (json.success && json.data) {
          setData(json.data);
        } else {
          setExpired(true);
        }
      })
      .catch(() => {
        setExpired(true);
        setActionError("Unable to load live emergency alert. Please retry or call 112 immediately.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  const handleAcknowledge = async () => {
    if (acknowledged || acknowledging) return;
    nativeHaptics.medium();
    setActionError(null);

    if (token === "demo") {
      setAcknowledged(true);
      return;
    }

    setAcknowledging(true);
    try {
      const res = await fetch(`/api/respond/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "acknowledge" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setActionError(json?.message || "Failed to acknowledge alert.");
        return;
      }
      setAcknowledged(true);
    } catch {
      setActionError("Network error sending acknowledgement.");
    } finally {
      setAcknowledging(false);
    }
  };

  const handleSendStatus = async (text: string) => {
    if (!text.trim() || submittingStatus) return;
    nativeHaptics.light();
    setActionError(null);

    if (token === "demo") {
      setData((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          responses: [
            {
              contactName: "You (Guardian)",
              statusText: text,
              createdAt: "Just now",
            },
            ...prev.responses,
          ],
        };
      });
      setStatusInput("");
      return;
    }

    setSubmittingStatus(true);
    try {
      const res = await fetch(`/api/respond/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "post_status", statusText: text.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setActionError(json?.message || "Failed to post status update.");
        return;
      }
      setData((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          responses: [
            {
              contactName: json.response?.contactName || "Safety Contact",
              statusText: json.response?.statusText || text.trim(),
              createdAt: "Just now",
            },
            ...prev.responses,
          ],
        };
      });
      setStatusInput("");
    } catch {
      setActionError("Network error posting status.");
    } finally {
      setSubmittingStatus(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface dark:bg-[#150D1E] flex items-center justify-center p-6 text-center">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (expired || !data) {
    return (
      <div className="min-h-screen bg-surface dark:bg-[#150D1E] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-error-container/50 text-error flex items-center justify-center mb-4">
          <span className="material-symbols-outlined text-[32px]">warning</span>
        </div>
        <h1 className="text-xl font-bold text-on-surface">Emergency Broadcast Closed</h1>
        <p className="text-xs text-on-surface-variant max-w-xs mt-1">
          This responder session has ended or was safely confirmed with PIN.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface dark:bg-[#150D1E] text-on-surface flex flex-col items-center py-6 px-4 font-sans max-w-[430px] mx-auto">
      {/* Emergency Header Strip */}
      <div className="w-full bg-tertiary-container text-white p-4 rounded-2xl shadow-sos flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center animate-pulse">
            <span className="material-symbols-outlined text-[24px]">crisis_alert</span>
          </div>
          <div>
            <h1 className="text-base font-black">EMERGENCY ALERT BROADCAST</h1>
            <p className="text-xs text-rose-200">
              {data.userName} triggered an urgent SOS dispatch
            </p>
          </div>
        </div>
      </div>

      {/* Map visual preview */}
      <div className="w-full mt-4 bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-4 shadow-glass border border-primary/10 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-primary dark:text-primary-fixed uppercase tracking-wider">
            Live Coordinates
          </span>
          <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" /> Live Telemetry
          </span>
        </div>

        <div
          className="w-full h-44 rounded-xl relative overflow-hidden bg-cover bg-center shadow-inner"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=700&q=80')",
          }}
        >
          <div className="absolute inset-0 bg-primary/20" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <span className="w-12 h-12 rounded-full bg-tertiary/40 animate-ping absolute" />
              <div className="w-6 h-6 rounded-full bg-tertiary-container border-2 border-white flex items-center justify-center shadow-lg">
                <span className="w-2 h-2 rounded-full bg-white" />
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-primary dark:text-primary-fixed">
            near_me
          </span>
          {data.location.address}
        </p>
      </div>

      {/* Responder Action Strip */}
      <div className="w-full mt-4 space-y-3">
        {actionError && (
          <div className="p-2.5 rounded-xl bg-error-container/50 border border-error/30 text-error text-xs font-semibold">
            {actionError}
          </div>
        )}
        <button
          onClick={handleAcknowledge}
          disabled={acknowledging}
          className={`w-full h-13 rounded-full font-black text-sm flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-60 ${
            acknowledged
              ? "bg-emerald-600 text-white"
              : "bg-primary-container text-white hover:bg-primary active:scale-95"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {acknowledged ? "check_circle" : "handshake"}
          </span>
          <span>
            {acknowledging
              ? "SENDING ACKNOWLEDGEMENT..."
              : acknowledged
              ? "YOU ACKNOWLEDGED: HELP DISPATCHED"
              : "I AM RESPONDING & COMING TO HELP"}
          </span>
        </button>

        <a
          href="tel:112"
          className="w-full h-12 rounded-full bg-tertiary-container hover:bg-tertiary text-white font-black text-xs flex items-center justify-center gap-2 shadow-sos active:scale-98 transition-all"
        >
          <span className="material-symbols-outlined text-[20px]">call</span>
          <span>DIAL 112 DISPATCH HOTLINE</span>
        </a>
      </div>

      {/* Responder Quick Status Feed */}
      <div className="w-full mt-4 bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-4 shadow-glass border border-primary/10 space-y-3">
        <h3 className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
          Guardian Coordination Feed
        </h3>

        {/* Quick status chips */}
        <div className="flex flex-wrap gap-1.5">
          {["On my way now", "Called police 112", "At the scene", "Calling victim"].map((msg) => (
            <button
              key={msg}
              onClick={() => handleSendStatus(msg)}
              className="px-3 py-1 rounded-full bg-surface-container hover:bg-surface-container-high text-xs font-semibold text-on-surface transition-colors"
            >
              {msg}
            </button>
          ))}
        </div>

        {/* Responses stream */}
        <div className="space-y-2 pt-2 border-t border-primary/10 max-h-48 overflow-y-auto">
          {data.responses.map((resp, i) => (
            <div
              key={i}
              className="bg-surface-container-low dark:bg-surface-container/40 p-2.5 rounded-xl text-xs space-y-0.5"
            >
              <div className="flex items-center justify-between font-bold text-on-surface">
                <span>{resp.contactName}</span>
                <span className="text-[10px] text-on-surface-variant">{resp.createdAt}</span>
              </div>
              <p className="text-on-surface-variant">{resp.statusText}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
