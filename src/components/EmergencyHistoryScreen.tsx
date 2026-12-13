"use client";

import React, { useState, useEffect } from "react";
import { HistoryIncident } from "@/lib/mock";
import { emergencyHistoryApi } from "@/lib/api";

export function EmergencyHistoryScreen() {
  const [incidents, setIncidents] = useState<HistoryIncident[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    emergencyHistoryApi
      .getAll()
      .then((data) => {
        if (isMounted) setIncidents(data);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);
  return (
    <div className="flex flex-col w-full px-4 py-3 space-y-4">
      {/* Header */}
      <div className="bg-surface-container-low dark:bg-surface-container/60 rounded-2xl p-4 shadow-sm border border-primary/10">
        <h1 className="text-xl font-bold text-on-surface">Incident History &amp; Audits</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Tamper-evident log of all tests, escort runs, and emergency broadcasts.
        </p>
      </div>

      {/* Incident List */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-6 text-center text-xs text-on-surface-variant border border-primary/10">
            Loading incident history...
          </div>
        ) : incidents.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-6 text-center space-y-1 border border-primary/10">
            <p className="text-sm font-bold text-on-surface">No Incidents Recorded</p>
            <p className="text-xs text-on-surface-variant">
              Your emergency alerts, check-in escalations, and practice drills will appear here.
            </p>
          </div>
        ) : (
          incidents.map((inc) => (
          <div
            key={inc.id}
            className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-xl p-4 shadow-sm border border-primary/10 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    inc.status === "resolved"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                      : inc.status === "false_alarm"
                      ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200"
                      : "bg-surface-container text-primary dark:text-primary-fixed"
                  }`}
                >
                  {inc.type}
                </span>
                <h3 className="text-sm font-bold text-on-surface mt-1">{inc.title}</h3>
              </div>
              <span className="text-[11px] text-on-surface-variant font-medium whitespace-nowrap">
                {inc.date}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-on-surface-variant bg-surface-container-low/50 dark:bg-surface-container/30 p-2 rounded-lg">
              <span className="material-symbols-outlined text-[15px] text-primary dark:text-primary-fixed">
                location_on
              </span>
              <span className="truncate">{inc.location}</span>
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] text-on-surface-variant">
              <span>{inc.guardiansAlerted} Guardians notified</span>
              <span className="font-semibold text-primary dark:text-primary-fixed">
                {inc.resolvedAt}
              </span>
            </div>
          </div>
          ))
        )}
      </div>
    </div>
  );
}
