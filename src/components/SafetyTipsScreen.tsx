"use client";

import React, { useState, useEffect } from "react";
import { safetyTipsApi, SafetyTipItem } from "@/lib/api";

export function SafetyTipsScreen() {
  const [tips, setTips] = useState<SafetyTipItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    safetyTipsApi.getAll().then((data) => {
      if (isMounted) setTips(data);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="flex flex-col w-full px-4 py-3 space-y-4">
      {/* Header */}
      <div className="bg-surface-container-low dark:bg-surface-container/60 rounded-2xl p-4 shadow-sm border border-primary/10">
        <h1 className="text-xl font-bold text-on-surface">Safety Knowledge &amp; Guides</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Curated situational protocols for night commutes, rideshares, and digital privacy.
        </p>
      </div>

      {/* Featured Card */}
      <div className="relative rounded-2xl overflow-hidden shadow-md bg-gradient-to-tr from-primary-container via-[#7847A4] to-secondary p-5 text-white">
        <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
          Featured Protocol
        </span>
        <h2 className="text-base font-bold mt-2">The 3-Point Ride Share Safety Rule</h2>
        <p className="text-xs text-purple-100 mt-1 leading-relaxed">
          Verify driver license plate, check child locks before sitting, and ensure live link is active.
        </p>
        <div className="flex items-center gap-2 mt-4 text-xs font-bold">
          <span>Read Checklist (3m)</span>
          <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
        </div>
      </div>

      {/* Tips list */}
      <div className="space-y-3">
        {tips.map((tip) => (
          <div
            key={tip.id}
            className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 flex flex-col justify-between space-y-2 hover:border-primary/30 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-secondary uppercase tracking-wider">
                {tip.category}
              </span>
              <span className="text-[10px] bg-surface-container text-on-surface-variant px-2 py-0.5 rounded-full font-semibold">
                {tip.readTime}
              </span>
            </div>
            <h3 className="text-sm font-bold text-on-surface">{tip.title}</h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">{tip.summary}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
