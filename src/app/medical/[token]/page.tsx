"use client";

import React, { useEffect, useState } from "react";
import { nativeHaptics } from "@/lib/native";

interface MedicalData {
  name: string;
  bloodGroup: string;
  allergies: string[];
  medications: string[];
  emergencyNotes: string;
  primaryContact: { name: string; phone: string; relation: string };
  expiresAt: string;
}

export default function MedicalIdPublicPage({ params }: { params: { token: string } }) {
  const [data, setData] = useState<MedicalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const token = params.token;
    if (token === "demo") {
      setData({
        name: "Ananya Sharma",
        bloodGroup: "O+ Positive",
        allergies: ["Penicillin", "Peanuts (Mild)"],
        medications: ["Asthma Inhaler (PRN)"],
        emergencyNotes: "Carries emergency rescue inhaler in outer bag pocket. Asthmatic trigger in dense smoke.",
        primaryContact: {
          name: "Priya Sharma",
          phone: "+91 98765 12345",
          relation: "Sister",
        },
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
      setLoading(false);
      return;
    }

    fetch(`/api/medical/token?token=${encodeURIComponent(token)}`)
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
        // Fallback demo for standalone preview
        setData({
          name: "Ananya Sharma",
          bloodGroup: "O+ Positive",
          allergies: ["Penicillin", "Peanuts (Mild)"],
          medications: ["Asthma Inhaler (PRN)"],
          emergencyNotes: "Carries emergency rescue inhaler in outer bag pocket. Asthmatic trigger in dense smoke.",
          primaryContact: {
            name: "Priya Sharma",
            phone: "+91 98765 12345",
            relation: "Sister",
          },
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [params.token]);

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
        <h1 className="text-xl font-bold text-on-surface">Emergency Medical ID Inactive</h1>
        <p className="text-xs text-on-surface-variant max-w-xs mt-1">
          This single-use or time-bounded medical emergency link has expired or was revoked by the patient.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface dark:bg-[#150D1E] text-on-surface flex flex-col items-center py-8 px-4 font-sans max-w-[430px] mx-auto">
      {/* Header Badge */}
      <div className="w-full flex items-center justify-between pb-4 border-b border-primary/10">
        <div className="flex items-center gap-2">
          <img src="/brand/logo.svg" alt="SaathSure" className="h-7 w-auto object-contain" />
        </div>
        <div className="flex items-center gap-1 bg-error-container/50 text-error px-2.5 py-0.5 rounded-full text-xs font-bold">
          <span className="material-symbols-outlined text-[16px]">medical_services</span>
          <span>Emergency Medical ID</span>
        </div>
      </div>

      {/* Main Profile Info */}
      <div className="w-full mt-4 space-y-4">
        <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-5 shadow-glass border border-primary/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider">
                Patient Identity
              </p>
              <h1 className="text-2xl font-black text-on-surface">{data.name}</h1>
            </div>
            <div className="w-14 h-14 rounded-xl bg-error-container/40 text-error flex flex-col items-center justify-center font-black">
              <span className="text-[9px] uppercase tracking-wider">Blood</span>
              <span className="text-base leading-none mt-0.5">{data.bloodGroup}</span>
            </div>
          </div>
        </div>

        {/* Critical Health Alerts */}
        <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-5 shadow-glass border border-primary/10 space-y-3">
          <div>
            <span className="text-[11px] text-error font-bold uppercase tracking-wider flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">warning</span>
              Documented Allergies
            </span>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {data.allergies.map((all, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-full bg-error-container/30 text-error font-semibold text-xs"
                >
                  {all}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-primary/10">
            <span className="text-[11px] text-primary dark:text-primary-fixed font-bold uppercase tracking-wider">
              Active Medications
            </span>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {data.medications.map((med, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-full bg-primary-fixed/50 dark:bg-primary/30 text-primary dark:text-primary-fixed font-semibold text-xs"
                >
                  {med}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-primary/10">
            <span className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider">
              Clinical &amp; First Responder Notes
            </span>
            <p className="text-xs text-on-surface leading-relaxed mt-1">{data.emergencyNotes}</p>
          </div>
        </div>

        {/* Primary Emergency Contact */}
        <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-5 shadow-glass border border-primary/10 space-y-3">
          <span className="text-[11px] text-secondary font-bold uppercase tracking-wider">
            Designated Family Contact
          </span>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-on-surface">{data.primaryContact.name}</h3>
              <p className="text-xs text-on-surface-variant">
                {data.primaryContact.relation} • {data.primaryContact.phone}
              </p>
            </div>
            <a
              href={`tel:${data.primaryContact.phone}`}
              onClick={() => nativeHaptics.heavy()}
              className="h-11 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">call</span>
              <span>Call Contact</span>
            </a>
          </div>
        </div>

        {/* Call 112 Direct Hotline */}
        <a
          href="tel:112"
          onClick={() => nativeHaptics.heavy()}
          className="w-full h-13 py-3.5 rounded-full bg-tertiary-container hover:bg-tertiary text-white font-black text-sm flex items-center justify-center gap-2 shadow-sos active:scale-[0.98] transition-all"
        >
          <span className="material-symbols-outlined text-[22px]">phone_in_talk</span>
          <span>DIAL 112 NATIONAL EMERGENCY DISPATCH</span>
        </a>
      </div>
    </div>
  );
}
