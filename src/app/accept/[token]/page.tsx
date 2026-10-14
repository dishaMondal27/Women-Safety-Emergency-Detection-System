"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  HeartHandshake,
  MapPin,
  BellRing,
  PhoneCall,
  Loader2,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";

interface InviteData {
  id: string;
  guardianName: string;
  guardianPhone: string;
  userName: string;
  relation: string;
  priorityTier: number;
  status: "pending" | "verified" | "declined";
  avatarUrl?: string | null;
}

export default function AcceptGuardianInvitePage({
  params,
}: {
  params: { token: string };
}) {
  const token = params.token;
  const [data, setData] = useState<InviteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"pending" | "verified" | "declined">("pending");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("Invitation link is missing a token.");
      setLoading(false);
      return;
    }

    fetch(`/api/accept/${encodeURIComponent(token)}`)
      .then((res) => {
        if (!res.ok) {
          throw new Error("Invitation not found or has expired.");
        }
        return res.json();
      })
      .then((json) => {
        if (json.success && json.data) {
          setData(json.data);
          setStatus(json.data.status || "pending");
        } else {
          throw new Error(json.message || "Failed to load invitation.");
        }
      })
      .catch((err) => {
        setError(err.message || "Unable to load invitation details.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  const handleAction = async (action: "accept" | "decline") => {
    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch(`/api/accept/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to submit response.");
      }

      setStatus(json.status);
      setMessage(json.message);
    } catch (err: any) {
      setError(err?.message || "An error occurred while updating your status.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7FF] dark:bg-[#150D1E] text-slate-800 dark:text-slate-100 flex flex-col justify-center items-center p-4 selection:bg-pink-500 selection:text-white">
      {/* Background radial glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-tr from-pink-400/15 to-purple-600/15 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-pink-100/70 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-900/40 text-primary dark:text-pink-300 text-xs font-bold mb-3 shadow-sm">
            <HeartHandshake className="w-4 h-4 text-primary" />
            <span>SaathSure Safety Circle</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Guardian Invitation
          </h1>
        </div>

        {/* Loading Skeleton */}
        {loading && (
          <div className="bg-white dark:bg-[#1D1226] rounded-3xl p-8 shadow-xl border border-pink-100 dark:border-pink-900/30 text-center space-y-4 animate-pulse">
            <div className="w-16 h-16 rounded-2xl bg-slate-200 dark:bg-slate-800 mx-auto" />
            <div className="h-5 w-48 bg-slate-200 dark:bg-slate-800 rounded-md mx-auto" />
            <div className="h-4 w-64 bg-slate-100 dark:bg-slate-800/60 rounded-md mx-auto" />
            <div className="h-28 bg-slate-100 dark:bg-slate-800/40 rounded-2xl" />
          </div>
        )}

        {/* Error State */}
        {!loading && error && !data && (
          <div className="bg-white dark:bg-[#1D1226] rounded-3xl p-8 shadow-xl border border-rose-200 dark:border-rose-900/30 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center mx-auto ring-4 ring-rose-100 dark:ring-rose-950/30">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Invitation Not Found
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {error}
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-200 transition-colors"
            >
              Go to SaathSure Home <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Content Card */}
        {!loading && data && (
          <div className="bg-white dark:bg-[#1D1226] rounded-3xl p-6 sm:p-7 shadow-2xl border border-pink-100 dark:border-pink-900/30 space-y-5">
            {/* User Inviter Header */}
            <div className="text-center space-y-2">
              <div className="relative inline-block">
                {data.avatarUrl ? (
                  <img
                    src={data.avatarUrl}
                    alt={data.guardianName}
                    className="w-16 h-16 rounded-2xl object-cover ring-4 ring-pink-100 dark:ring-pink-900/40 mx-auto"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-pink-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-pink-500/25">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1D1226] flex items-center justify-center text-[10px] text-white">
                  ✓
                </span>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Emergency Protection Invite
                </p>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  {data.userName}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  has chosen you (<strong>{data.guardianName}</strong>) as their{" "}
                  <span className="text-primary font-bold">{data.relation || "Emergency Guardian"}</span>.
                </p>
              </div>
            </div>

            {/* Current Status Pill */}
            <div className="flex items-center justify-center gap-2 py-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Current Status:
              </span>
              {status === "verified" ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified Guardian
                </span>
              ) : status === "declined" ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-bold border border-rose-200 dark:border-rose-800">
                  <XCircle className="w-3.5 h-3.5" /> Declined
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-bold border border-amber-200 dark:border-amber-800">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  Response Pending
                </span>
              )}
            </div>

            {/* Role Responsibilities */}
            <div className="bg-[#FAF6FD] dark:bg-[#150D1E] rounded-2xl p-4 border border-pink-100/60 dark:border-pink-900/20 space-y-3 text-xs">
              <span className="font-bold text-slate-900 dark:text-white block">
                What this means for you:
              </span>
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-pink-100 dark:bg-pink-950 text-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                    <BellRing className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-snug">
                    <strong>Instant SOS Notification:</strong> You will be alerted via SMS and call if {data.userName} triggers SOS or detects a fall.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-pink-100 dark:bg-pink-950 text-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-snug">
                    <strong>Live GPS Escort:</strong> You get a secure link to follow their live location path until they confirm they are safe.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-pink-100 dark:bg-pink-950 text-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                    <PhoneCall className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-snug">
                    <strong>No App Download Needed:</strong> All emergency details open securely in your mobile browser.
                  </p>
                </div>
              </div>
            </div>

            {/* Feedback / Alert messages */}
            {message && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{message}</span>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              {status === "pending" ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleAction("accept")}
                    disabled={submitting}
                    className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Accept Guardian Role
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAction("decline")}
                    disabled={submitting}
                    className="w-full py-3 px-6 rounded-2xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 dark:bg-slate-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 text-slate-600 dark:text-slate-300 font-semibold text-xs border border-transparent hover:border-rose-200 dark:hover:border-rose-900 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <XCircle className="w-4 h-4" />
                    Decline
                  </button>
                </>
              ) : status === "verified" ? (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-1">
                    <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                      ✓ You are a verified Emergency Guardian
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      You will be immediately alerted if {data.userName} triggers an emergency SOS.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAction("decline")}
                    disabled={submitting}
                    className="w-full py-2.5 text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    Opt-out / Decline role
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-center space-y-1">
                    <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                      You have declined this invitation
                    </p>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300">
                      {data.userName} has been notified. You can still accept below if this was a mistake.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAction("accept")}
                    disabled={submitting}
                    className="w-full py-3 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Changed your mind? Tap to Accept
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 mt-6">
          SaathSure Women&apos;s Safety &bull; End-to-End Emergency Protection
        </p>
      </div>
    </div>
  );
}
