"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useAuth } from "@/lib/auth/index";
import { authenticatedFetch } from "@/lib/api";
import { nativeHaptics } from "@/lib/native";
import { Loader2 } from "lucide-react";

interface MedicalProfileData {
  id?: string;
  bloodType: string | null;
  allergies: string | null;
  medications: string | null;
  notes: string | null;
  emergencyContactName: string | null;
  emergencyContactRelation: string | null;
  emergencyContactPhone: string | null;
  shareConsent: boolean;
}

const BLOOD_TYPES = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-", "Unknown"];

export default function MedicalIdPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<MedicalProfileData | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [token, setToken] = useState<string>("");

  // Form states
  const [bloodType, setBloodType] = useState("O+");
  const [allergies, setAllergies] = useState("");
  const [medications, setMedications] = useState("");
  const [notes, setNotes] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactRelation, setEmergencyContactRelation] = useState("Mother");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [shareConsent, setShareConsent] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Redirect unauthenticated visitors
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  // Load medical profile from API
  const fetchMedicalProfile = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await authenticatedFetch("/api/medical");
      if (!res.ok) {
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        throw new Error("Failed to load medical profile");
      }

      const json = await res.json();
      if (json.success && json.data) {
        const p: MedicalProfileData | null = json.data.profile;
        setProfile(p);
        setToken(json.data.token || "");

        if (p) {
          setBloodType(p.bloodType || "O+");
          setAllergies(p.allergies || "");
          setMedications(p.medications || "");
          setNotes(p.notes || "");
          setEmergencyContactName(p.emergencyContactName || "");
          setEmergencyContactRelation(p.emergencyContactRelation || "Mother");
          setEmergencyContactPhone(p.emergencyContactPhone || "");
          setShareConsent(p.shareConsent ?? true);

          // Generate QR code if token exists
          if (json.data.token) {
            const origin = typeof window !== "undefined" ? window.location.origin : "https://saathsure.app";
            const publicUrl = `${origin}/medical/${json.data.token}`;
            const qrUrl = await QRCode.toDataURL(publicUrl, {
              width: 240,
              margin: 1.5,
              color: {
                dark: "#2B2140",
                light: "#FFFFFF",
              },
            });
            setQrDataUrl(qrUrl);
          }
        }
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load medical information");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchMedicalProfile();
    }
  }, [isAuthenticated, fetchMedicalProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    nativeHaptics.medium();

    try {
      const payload = {
        bloodType: bloodType.trim() || null,
        allergies: allergies.trim() || null,
        medications: medications.trim() || null,
        notes: notes.trim() || null,
        emergencyContactName: emergencyContactName.trim() || null,
        emergencyContactRelation: emergencyContactRelation.trim() || null,
        emergencyContactPhone: emergencyContactPhone.trim() || null,
        shareConsent,
      };

      const res = await authenticatedFetch("/api/medical", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to save medical profile");
      }

      setProfile(json.data);
      setIsEditing(false);
      setSuccessMessage("Medical profile saved successfully!");
      nativeHaptics.light();

      // Refresh to update token and QR
      await fetchMedicalProfile();
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred while saving.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#FFF7FF] dark:bg-[#150D1E] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 dark:bg-primary-container/20 flex items-center justify-center p-2 mb-3">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
        <p className="text-xs font-semibold text-on-surface-variant">Loading your Medical ID...</p>
      </div>
    );
  }

  const patientName = user?.name || "Patient";

  return (
    <div className="min-h-screen bg-[#FFF7FF] dark:bg-[#150D1E] text-on-surface flex flex-col justify-between py-6 px-4 font-sans max-w-[440px] mx-auto">
      {/* Top Header */}
      <div className="w-full flex items-center justify-between pb-3 border-b border-primary/10">
        <button
          onClick={() => router.push("/home")}
          className="flex items-center gap-1 text-xs font-bold text-primary dark:text-primary-fixed hover:underline"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Back</span>
        </button>
        <div className="flex items-center gap-1.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 px-3 py-1 rounded-full text-xs font-bold border border-rose-500/20">
          <span className="material-symbols-outlined text-[16px]">medical_services</span>
          <span>Emergency Medical ID</span>
        </div>
      </div>

      {error && (
        <div className="mt-3 p-3 rounded-xl bg-error-container/40 border border-error/30 text-error text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="mt-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{successMessage}</span>
        </div>
      )}

      {/* VIEW 1: Form View (Add / Edit) - Styled in same style as login page */}
      {isEditing || !profile ? (
        <div className="w-full my-auto py-4 space-y-4">
          {!profile && !isEditing ? (
            /* Empty State */
            <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-3xl p-6 shadow-sm border border-primary/15 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-sm">
                <span className="material-symbols-outlined text-[36px]">health_and_safety</span>
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-[#241339] dark:text-[#F8EDFF]">
                  No Medical Profile Added
                </h2>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Your Emergency Medical ID is completely optional. If configured, paramedics and emergency responders can scan your QR code during distress to view critical health information.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  nativeHaptics.light();
                  setIsEditing(true);
                }}
                className="w-full h-12 rounded-full bg-primary-container text-white font-bold text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[20px]">add</span>
                <span>Add Medical Details</span>
              </button>
            </div>
          ) : (
            /* Medical Details Form in the same style as login page */
            <div className="w-full">
              {/* Form Header */}
              <div className="text-center pb-2">
                <h1 className="text-xl font-extrabold text-[#241339] dark:text-[#F8EDFF] tracking-tight">
                  {profile ? "Edit Medical Details" : "Add Emergency Medical ID"}
                </h1>
                <p className="text-xs text-on-surface-variant mt-1">
                  All fields are optional. Fill only what you want emergency responders to see.
                </p>
              </div>

              <form onSubmit={handleSave} className="space-y-3.5 mt-2">
                {/* Blood Type */}
                <div>
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                    Blood Type
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                      bloodtype
                    </span>
                    <select
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value)}
                      className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 pl-11 pr-4 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                    >
                      {BLOOD_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Allergies */}
                <div>
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                    Documented Allergies
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                      warning
                    </span>
                    <input
                      type="text"
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      placeholder="e.g. Penicillin, Peanuts, Sulfa"
                      className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 pl-11 pr-4 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                    />
                  </div>
                </div>

                {/* Medications */}
                <div>
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                    Active Medications
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                      medication
                    </span>
                    <input
                      type="text"
                      value={medications}
                      onChange={(e) => setMedications(e.target.value)}
                      placeholder="e.g. Inhaler (Asthma), Insulin"
                      className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 pl-11 pr-4 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                    />
                  </div>
                </div>

                {/* Clinical Notes */}
                <div>
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                    Clinical &amp; First Responder Notes
                  </label>
                  <div className="relative">
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Asthmatic trigger in dense smoke. Carries rescue inhaler in bag."
                      className="w-full rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 p-3 text-sm text-on-surface focus:outline-none focus:border-primary-container resize-none"
                    />
                  </div>
                </div>

                {/* Designated Emergency Contact Section */}
                <div className="pt-2 border-t border-primary/10 space-y-3">
                  <span className="text-xs font-bold text-primary dark:text-primary-fixed uppercase tracking-wider block">
                    Designated Emergency Contact
                  </span>

                  <div>
                    <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                      Contact Name
                    </label>
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                        person
                      </span>
                      <input
                        type="text"
                        value={emergencyContactName}
                        onChange={(e) => setEmergencyContactName(e.target.value)}
                        placeholder="e.g. Mom / Priya Sharma"
                        className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 pl-11 pr-4 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                        Relationship
                      </label>
                      <input
                        type="text"
                        value={emergencyContactRelation}
                        onChange={(e) => setEmergencyContactRelation(e.target.value)}
                        placeholder="Mother, Spouse, Sister"
                        className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 px-3 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={emergencyContactPhone}
                        onChange={(e) => setEmergencyContactPhone(e.target.value)}
                        placeholder="+91 9876543210"
                        className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 px-3 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                      />
                    </div>
                  </div>
                </div>

                {/* Consent Toggle: Share my medical details in emergencies */}
                <div className="p-3.5 rounded-2xl bg-surface-container-low dark:bg-surface-container border border-primary/20 space-y-1">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-bold text-on-surface">
                      Share my medical details in emergencies
                    </span>
                    <input
                      type="checkbox"
                      checked={shareConsent}
                      onChange={(e) => setShareConsent(e.target.checked)}
                      className="w-5 h-5 rounded text-primary accent-primary cursor-pointer"
                    />
                  </label>
                  <p className="text-[11px] text-on-surface-variant leading-relaxed">
                    When enabled, emergency responders scanning your QR code can view these critical details to administer prompt medical aid.
                  </p>
                </div>

                {/* Submit & Cancel Buttons */}
                <div className="flex gap-2 pt-2">
                  {profile && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      disabled={saving}
                      className="flex-1 h-12 rounded-full border border-primary/20 text-on-surface font-bold text-xs hover:bg-surface-container transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 h-12 rounded-full bg-primary-container text-white font-bold text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <span>Save Medical Details</span>
                        <span className="material-symbols-outlined text-[18px]">check</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      ) : (
        /* VIEW 2: Active Medical ID Card with User's own data and Dynamic QR Code */
        <div className="w-full my-auto py-2 space-y-4">
          {/* Patient Card */}
          <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-5 shadow-glass border border-primary/10">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider">
                  Patient Identity
                </p>
                <h1 className="text-2xl font-black text-on-surface">{patientName}</h1>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {user?.phone || user?.email || "SaathSure Protected"}
                </p>
              </div>
              <div className="w-16 h-16 rounded-xl bg-error-container/40 text-error flex flex-col items-center justify-center font-black shadow-sm">
                <span className="text-[9px] uppercase tracking-wider">Blood</span>
                <span className="text-lg leading-none mt-0.5">{profile.bloodType || "N/A"}</span>
              </div>
            </div>
          </div>

          {/* QR Code Section */}
          <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-5 shadow-glass border border-primary/10 flex flex-col items-center text-center space-y-3">
            <div className="flex items-center justify-between w-full">
              <span className="text-xs font-bold text-primary dark:text-primary-fixed uppercase tracking-wider">
                Emergency Responder QR
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  profile.shareConsent
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                    : "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20"
                }`}
              >
                {profile.shareConsent ? "Sharing Active" : "Sharing Paused"}
              </span>
            </div>

            {qrDataUrl ? (
              <div className="p-3 bg-white rounded-2xl shadow-md border border-primary/10 inline-block">
                <img src={qrDataUrl} alt="Medical ID QR Code" className="w-44 h-44 object-contain" />
              </div>
            ) : (
              <div className="w-44 h-44 bg-surface-container-low rounded-2xl flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            )}

            <p className="text-[11px] text-on-surface-variant max-w-xs">
              First responders can scan this code to view your verified medical profile during an emergency.
            </p>
          </div>

          {/* Critical Health Alerts */}
          <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-5 shadow-glass border border-primary/10 space-y-3">
            <div>
              <span className="text-[11px] text-error font-bold uppercase tracking-wider flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">warning</span>
                Documented Allergies
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {profile.allergies ? (
                  profile.allergies.split(",").map((a, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-full bg-error-container/30 text-error font-semibold text-xs"
                    >
                      {a.trim()}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-on-surface-variant">No known allergies reported</span>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-primary/10">
              <span className="text-[11px] text-primary dark:text-primary-fixed font-bold uppercase tracking-wider">
                Active Medications
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {profile.medications ? (
                  profile.medications.split(",").map((m, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-full bg-primary-fixed/50 dark:bg-primary/30 text-primary dark:text-primary-fixed font-semibold text-xs"
                    >
                      {m.trim()}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-on-surface-variant">No regular medications reported</span>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-primary/10">
              <span className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider">
                Clinical &amp; First Responder Notes
              </span>
              <p className="text-xs text-on-surface leading-relaxed mt-1">
                {profile.notes || "No special instructions provided."}
              </p>
            </div>
          </div>

          {/* Primary Designated Emergency Contact */}
          {profile.emergencyContactName && (
            <div className="bg-surface-container-lowest dark:bg-[#1E1329] rounded-2xl p-5 shadow-glass border border-primary/10 space-y-3">
              <span className="text-[11px] text-secondary font-bold uppercase tracking-wider">
                Designated Emergency Contact
              </span>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-on-surface">{profile.emergencyContactName}</h3>
                  <p className="text-xs text-on-surface-variant">
                    {profile.emergencyContactRelation || "Emergency Contact"} •{" "}
                    {profile.emergencyContactPhone || "No Phone"}
                  </p>
                </div>
                {profile.emergencyContactPhone && (
                  <a
                    href={`tel:${profile.emergencyContactPhone}`}
                    onClick={() => nativeHaptics.heavy()}
                    className="h-11 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px]">call</span>
                    <span>Call</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-1 flex gap-2">
            <button
              type="button"
              onClick={() => {
                nativeHaptics.light();
                setIsEditing(true);
              }}
              className="w-full h-12 rounded-full border border-primary/25 bg-surface-container-lowest dark:bg-[#1E1329] text-primary dark:text-primary-fixed font-bold text-sm shadow-sm hover:bg-surface-container-low active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">edit</span>
              <span>Edit Medical Details</span>
            </button>
          </div>
        </div>
      )}

      {/* Footer Info */}
      <div className="text-center pt-4 border-t border-primary/10 text-[11px] text-on-surface-variant space-y-1">
        <p>Encrypted medical profile. Responders only view during authorized emergencies.</p>
        <div className="flex justify-center gap-3">
          <Link href="/privacy" className="hover:underline">
            Privacy Rights
          </Link>
          <span>&bull;</span>
          <Link href="/terms" className="hover:underline">
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
