"use client";

import React, { useState, useRef, useEffect } from "react";
import { Guardian } from "@/lib/mock";
import { contactsApi } from "@/lib/api";
import { nativeHaptics } from "@/lib/native";

interface EditGuardianModalProps {
  isOpen: boolean;
  onClose: () => void;
  guardian: Guardian | null;
  onSaved: (updatedGuardian: Guardian) => void;
  onDeleted: (guardianId: string) => void;
}

const RELATION_OPTIONS = [
  "Mother",
  "Father",
  "Sister",
  "Brother",
  "Partner / Spouse",
  "Friend",
  "Roommate",
  "Colleague",
  "Family",
  "Other",
];

export function EditGuardianModal({
  isOpen,
  onClose,
  guardian,
  onSaved,
  onDeleted,
}: EditGuardianModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("Mother");
  const [customRelation, setCustomRelation] = useState("");
  const [priorityTier, setPriorityTier] = useState(1);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [photoBase64, setPhotoBase64] = useState<string | null | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (guardian && isOpen) {
      setName(guardian.name || "");
      setPhone(guardian.phone || "");
      
      const rel = guardian.relationship || "Mother";
      if (RELATION_OPTIONS.includes(rel)) {
        setRelationship(rel);
        setCustomRelation("");
      } else {
        setRelationship("Other");
        setCustomRelation(rel);
      }

      setPriorityTier(guardian.priority || 1);
      setPhotoPreview(guardian.avatar || "");
      setPhotoBase64(undefined); // undefined means no change
      setIsSaving(false);
      setIsDeleting(false);
      setShowDeleteConfirm(false);
      setErrorMessage(null);
    }
  }, [guardian, isOpen]);

  if (!isOpen || !guardian) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (PNG, JPG, WebP, etc.).");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage("Image file size should not exceed 2MB.");
      return;
    }

    setErrorMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPhotoPreview(dataUrl);
      setPhotoBase64(dataUrl);
      nativeHaptics.light();
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview("");
    setPhotoBase64(null); // null means clear avatar in DB
    nativeHaptics.light();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage("Guardian full name is required.");
      return;
    }
    if (!phone.trim()) {
      setErrorMessage("Guardian phone number is required.");
      return;
    }

    const finalRelation =
      relationship === "Other" && customRelation.trim()
        ? customRelation.trim()
        : relationship;

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const payload: {
        name: string;
        phone: string;
        relation: string;
        priorityTier: number;
        avatarUrl?: string | null;
      } = {
        name: name.trim(),
        phone: phone.trim(),
        relation: finalRelation,
        priorityTier,
      };

      if (photoBase64 !== undefined) {
        payload.avatarUrl = photoBase64;
      }

      const res = await contactsApi.patchGuardian(guardian.id, payload);

      if (!res.success || !res.data) {
        setErrorMessage(res.error || "Failed to update guardian. Please try again.");
        setIsSaving(false);
        return;
      }

      nativeHaptics.medium();
      onSaved(res.data);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || "An unexpected error occurred while saving.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) {
      setShowDeleteConfirm(true);
      nativeHaptics.medium();
      return;
    }

    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const res = await contactsApi.deleteGuardian(guardian.id);
      if (!res.success) {
        setErrorMessage(res.error || "Failed to delete guardian. Please try again.");
        setIsDeleting(false);
        return;
      }

      nativeHaptics.heavy();
      onDeleted(guardian.id);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || "An unexpected error occurred while deleting.");
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-surface dark:bg-[#1C1425] rounded-3xl shadow-2xl border border-primary/20 overflow-hidden animate-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-primary/10">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[22px]">
              edit_square
            </span>
            <div>
              <h2 className="font-bold text-base text-on-surface">Edit Guardian</h2>
              <p className="text-[11px] text-on-surface-variant">Update contact details & emergency role</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Avatar Upload with Live Preview */}
          <div className="flex flex-col items-center justify-center space-y-2 pb-1">
            <div
              className="relative group cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
              title="Click to choose a photo from your gallery"
            >
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt={name || "Guardian Preview"}
                  className="w-20 h-20 rounded-full object-cover ring-4 ring-primary/20 group-hover:ring-primary/40 transition-all shadow-md"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-primary/10 dark:bg-primary-container/40 flex items-center justify-center text-primary dark:text-primary-fixed ring-4 ring-primary/20 group-hover:ring-primary/40 transition-all shadow-md">
                  <span className="material-symbols-outlined text-[38px]">person</span>
                </div>
              )}

              <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="material-symbols-outlined text-white text-[22px]">add_a_photo</span>
              </div>

              <button
                type="button"
                className="absolute bottom-0 right-0 w-7 h-7 bg-primary text-white rounded-full flex items-center justify-center shadow-md ring-2 ring-surface"
              >
                <span className="material-symbols-outlined text-[15px]">photo_camera</span>
              </button>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handlePhotoSelect}
              className="hidden"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-primary dark:text-primary-fixed hover:underline"
              >
                Upload from Gallery
              </button>
              {photoPreview && (
                <>
                  <span className="text-outline-variant">•</span>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-xs font-medium text-error hover:underline"
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
            <p className="text-[10px] text-on-surface-variant">PNG, JPG or WebP up to 2MB</p>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-error-container/40 border border-error/20 text-error text-xs font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Full Name */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface">Full Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mom / Priya Sharma"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low dark:bg-surface-container/60 border border-primary/20 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Phone Number */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface">Phone Number *</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +91 98765 43210"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low dark:bg-surface-container/60 border border-primary/20 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Relationship Selector */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface">Relationship</label>
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low dark:bg-surface-container/60 border border-primary/20 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {RELATION_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            {relationship === "Other" && (
              <input
                type="text"
                value={customRelation}
                onChange={(e) => setCustomRelation(e.target.value)}
                placeholder="Specify relationship (e.g. Neighbor)"
                className="w-full mt-2 px-3.5 py-2 rounded-xl bg-surface-container-low dark:bg-surface-container/60 border border-primary/20 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            )}
          </div>

          {/* Priority Tier */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface">Priority Emergency Tier</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { tier: 1, label: "Tier 1", desc: "Instant Call/SOS" },
                { tier: 2, label: "Tier 2", desc: "SMS & Alert" },
                { tier: 3, label: "Tier 3", desc: "Notification" },
              ].map((t) => (
                <button
                  type="button"
                  key={t.tier}
                  onClick={() => setPriorityTier(t.tier)}
                  className={`p-2 rounded-xl text-center border transition ${
                    priorityTier === t.tier
                      ? "border-primary bg-primary text-white font-bold shadow"
                      : "border-primary/20 bg-surface-container-low text-on-surface hover:bg-surface-container"
                  }`}
                >
                  <div className="text-xs font-bold">{t.label}</div>
                  <div className="text-[9px] opacity-80 mt-0.5">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Invite Delivery Section for Pending or Declined Guardians */}
          {(guardian?.consentStatus === "pending" || guardian?.consentStatus === "declined") && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/20 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  Invitation Status: {guardian?.consentStatus === "declined" ? "Declined" : "Pending Acceptance"}
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                Send or re-send the invitation directly so they can accept emergency circle alerts:
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    nativeHaptics.medium();
                    const token = guardian.consentToken || guardian.id;
                    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
                    const inviteUrl = `${origin}/accept/${token}`;
                    const cleanPhone = (phone || guardian.phone || "").replace(/[^0-9]/g, "");
                    const inviteText = `Hi ${name || guardian.name}, I have chosen you as my emergency guardian on SaathSure. You will receive live alerts in an emergency. Tap here to accept or decline: ${inviteUrl}`;
                    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(inviteText)}`;
                    window.open(url, "_blank", "noopener,noreferrer");
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                >
                  <span>WhatsApp Invite</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    nativeHaptics.light();
                    const token = guardian.consentToken || guardian.id;
                    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
                    const inviteUrl = `${origin}/accept/${token}`;
                    try {
                      await navigator.clipboard.writeText(inviteUrl);
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 2500);
                    } catch {
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 2500);
                    }
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-surface-container-high dark:bg-surface-container text-on-surface text-xs font-bold border border-primary/10 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <span>{copiedInvite ? "Copied!" : "Copy Link"}</span>
                </button>
              </div>
            </div>
          )}

          {/* Delete Danger Section */}
          <div className="pt-2 border-t border-primary/10">
            {showDeleteConfirm ? (
              <div className="p-3 rounded-2xl bg-error-container/30 border border-error/30 space-y-2">
                <div className="flex items-center gap-2 text-error text-xs font-bold">
                  <span className="material-symbols-outlined text-[18px]">warning</span>
                  <span>Remove {guardian.name} from safety circle?</span>
                </div>
                <p className="text-[11px] text-on-surface-variant">
                  They will no longer receive emergency distress alerts or live telemetry during an SOS.
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    disabled={isDeleting}
                    className="flex-1 py-1.5 rounded-xl border border-primary/20 text-xs font-semibold text-on-surface hover:bg-surface-container"
                  >
                    Keep Guardian
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="flex-1 py-1.5 rounded-xl bg-error text-white text-xs font-bold hover:bg-error/90 flex items-center justify-center gap-1 shadow-sm"
                  >
                    {isDeleting ? (
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[15px]">delete_forever</span>
                        <span>Confirm Delete</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleDelete}
                className="w-full py-2 px-3 rounded-xl text-error hover:bg-error-container/30 transition-colors text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                <span>Delete Guardian</span>
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isDeleting}
              className="flex-1 py-2.5 rounded-full border border-primary/20 text-on-surface text-xs font-bold hover:bg-surface-container transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isDeleting}
              className="flex-1 py-2.5 rounded-full bg-primary text-white text-xs font-bold hover:bg-primary/90 shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[16px]">check</span>
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
