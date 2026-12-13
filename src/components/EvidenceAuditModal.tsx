"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldAlert,
  Clock,
  User,
  Eye,
  FileText,
  Mic,
  MapPin,
  Heart,
  RefreshCw,
  Loader2,
  Lock,
} from "lucide-react";
import { authenticatedFetch } from "@/lib/api";

interface AuditLogItem {
  id: string;
  userId: string;
  resourceType: "audio_chunk" | "incident_report" | "medical_id" | "location_breadcrumbs";
  resourceId: string;
  accessedBy: string;
  accessorRole: string;
  action: string;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
}

interface EvidenceAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function EvidenceAuditModal({ isOpen, onClose }: EvidenceAuditModalProps) {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch("/api/audit/logs");
      const json = await res.json();
      if (json.success && Array.isArray(json.data?.logs)) {
        setLogs(json.data.logs);
      }
    } catch (e) {
      console.error("Failed to load audit logs", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getResourceBadge = (type: string) => {
    switch (type) {
      case "audio_chunk":
        return { label: "Encrypted Audio", color: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300", icon: Mic };
      case "incident_report":
        return { label: "Incident Report", color: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300", icon: FileText };
      case "medical_id":
        return { label: "Medical ID QR", color: "bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300", icon: Heart };
      default:
        return { label: "GPS Trail", color: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300", icon: MapPin };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white dark:bg-[#20152D] rounded-3xl border border-[#EADDF5] dark:border-[#3A2254] shadow-2xl p-6 text-[#2B2140] dark:text-[#EADDF5] space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-[#5B2A86] dark:text-[#DC96E6] flex items-center justify-center font-bold">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#5B2A86] dark:text-[#EADDF5]">
                Evidence Access Audit Log
              </h3>
              <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                Every view or stream of your private emergency records
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#2D1B42] text-gray-500 hover:text-gray-900 dark:hover:text-white flex items-center justify-center font-bold text-sm"
          >
            ✕
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-[#FAF6FD] dark:bg-[#1E122B] border border-[#EADDF5] dark:border-[#38264F] text-[11px] text-[#73648B] dark:text-[#A798C0] flex items-start space-x-2">
          <Lock className="w-4 h-4 text-[#5B2A86] dark:text-[#DC96E6] flex-shrink-0 mt-0.5" />
          <span>
            This tamper-evident ledger displays who accessed your audio clips, medical profile, or PDF reports, along with their verified role, timestamp, and device fingerprint.
          </span>
        </div>

        {loading ? (
          <div className="p-8 flex flex-col items-center justify-center space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#5B2A86]" />
            <span className="text-xs text-[#73648B]">Verifying ledger cryptograms...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#73648B]">No evidence accesses recorded yet.</div>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {logs.map((log) => {
              const badge = getResourceBadge(log.resourceType);
              const formattedDate = new Date(log.timestamp).toLocaleString("en-IN", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center space-x-1 ${badge.color}`}
                    >
                      <badge.icon className="w-3 h-3" />
                      <span>{badge.label}</span>
                    </span>
                    <span className="text-[10px] text-[#73648B] dark:text-[#A798C0] font-mono">
                      {formattedDate}
                    </span>
                  </div>

                  <div className="text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#2B2140] dark:text-white">
                        Accessed by: {log.accessedBy}
                      </span>
                      <span className="text-[10px] font-mono text-purple-600 dark:text-purple-300">
                        {log.action}
                      </span>
                    </div>
                    {log.ipAddress && (
                      <p className="text-[10px] text-[#73648B] dark:text-[#A798C0] mt-0.5 font-mono">
                        Network: {log.ipAddress} &bull; {log.userAgent?.split("(")[0].trim()}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-2 border-t border-[#EADDF5] dark:border-[#38264F] flex justify-between items-center">
          <button
            onClick={fetchLogs}
            className="text-xs font-bold text-[#5B2A86] dark:text-[#DC96E6] hover:underline flex items-center space-x-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Log</span>
          </button>
          <button
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-gray-100 dark:bg-[#2E2042] text-[#2B2140] dark:text-white font-bold text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
