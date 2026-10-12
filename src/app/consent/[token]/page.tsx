"use client";

import React, { useState, useEffect } from "react";
import { ShieldCheck, CheckCircle2, XCircle, Users, HeartHandshake } from "lucide-react";

export default function ConsentPage({ params }: { params: { token: string } }) {
  const token = params.token;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentStatus, setCurrentStatus] = useState<string>("pending");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`/api/consent/${token}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setData(json.data);
          setCurrentStatus(json.data.status || "pending");
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const handleAction = async (action: "accept" | "decline" | "opt_out") => {
    try {
      const res = await fetch(`/api/consent/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (json.success) {
        setCurrentStatus(json.status);
        setMessage(json.message);
      }
    } catch {}
  };

  const userName = data?.userName || "Disha Sharma";
  const contactName = data?.name || "Safety Contact";

  return (
    <div className="min-h-screen bg-[#FAF6FD] dark:bg-[#181224] text-[#2B2140] dark:text-[#F3EAFB] flex flex-col justify-center items-center p-5">
      <div className="bg-white dark:bg-[#1E1428] w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-[#EADDF5] dark:border-[#38264F] space-y-5 text-center">
        {/* Header Icon */}
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#5B2A86] to-[#B15CBE] text-white flex items-center justify-center mx-auto shadow-purpleGlow">
          <HeartHandshake className="w-7 h-7" />
        </div>

        <div className="space-y-1">
          <h1 className="text-lg font-black tracking-tight text-[#5B2A86] dark:text-[#DC96E6]">
            Safety Circle Guardian Invite
          </h1>
          <p className="text-xs text-[#73648B] dark:text-[#A798C0] leading-relaxed">
            <strong>{userName}</strong> has chosen you as a trusted <strong>Tier-{data?.priorityTier || 1} Safety Contact</strong> on SaathSure.
          </p>
        </div>

        {/* Role Explanation Card */}
        <div className="p-3.5 rounded-2xl bg-[#FAF6FD] dark:bg-[#251836] border border-[#EADDF5] dark:border-[#38264F] text-left text-xs space-y-2 text-[#73648B] dark:text-[#A798C0]">
          <span className="font-bold text-[#2B2140] dark:text-white block">What does this role entail?</span>
          <ul className="space-y-1 text-[11px] list-disc list-inside leading-relaxed">
            <li>You will receive SMS alerts and automated voice calls during an SOS.</li>
            <li>You get access to her live GPS location trail until the incident resolves.</li>
            <li>No app download or account creation is required to help.</li>
          </ul>
        </div>

        {/* Current Status Pill */}
        <div className="flex items-center justify-center space-x-1.5 text-xs font-bold">
          <span>Status:</span>
          {currentStatus === "verified" ? (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              ✓ Verified & Active
            </span>
          ) : currentStatus === "declined" ? (
            <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
              Declined
            </span>
          ) : currentStatus === "opted_out" ? (
            <span className="px-2.5 py-0.5 rounded-full bg-gray-200 text-gray-700">
              Opted Out
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
              Pending Response
            </span>
          )}
        </div>

        {message && (
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 p-2 rounded-xl border border-emerald-200">
            {message}
          </p>
        )}

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          {currentStatus !== "verified" && (
            <button
              onClick={() => handleAction("accept")}
              className="w-full py-3.5 rounded-2xl bg-[#5B2A86] hover:bg-[#431C64] text-white font-bold text-xs shadow-md transition flex items-center justify-center space-x-1.5 active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Accept & Verify Guardian Role</span>
            </button>
          )}

          {currentStatus !== "declined" && (
            <button
              onClick={() => handleAction("decline")}
              className="w-full py-2.5 rounded-2xl bg-white dark:bg-[#261B36] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-semibold text-xs hover:bg-gray-50 transition"
            >
              Decline Invitation
            </button>
          )}

          {currentStatus === "verified" && (
            <button
              onClick={() => handleAction("opt_out")}
              className="text-[11px] text-gray-500 hover:underline pt-1 block mx-auto"
            >
              Opt out at any time
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
