"use client";

import React, { useState, useRef, useEffect } from "react";
import { nativeHaptics } from "@/lib/native";
import { userProfileApi } from "@/lib/api";

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProfileUpdated: (updatedUser: {
    name: string;
    email: string;
    phone?: string | null;
    avatarUrl?: string;
  }) => void;
  initialData: {
    name: string;
    email: string;
    phone?: string | null;
    avatarUrl?: string;
  };
}

export function EditProfileModal({
  isOpen,
  onClose,
  onProfileUpdated,
  initialData,
}: EditProfileModalProps) {
  const [name, setName] = useState(initialData.name || "");
  const [email, setEmail] = useState(initialData.email || "");
  const [phone, setPhone] = useState(initialData.phone || "");
  const [avatarPreview, setAvatarPreview] = useState(
    initialData.avatarUrl || ""
  );
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(
    initialData.avatarUrl
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(initialData.name || "");
      setEmail(initialData.email || "");
      setPhone(initialData.phone || "");
      setAvatarPreview(initialData.avatarUrl || "");
      setAvatarDataUrl(initialData.avatarUrl);
      setErrorMessage(null);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (PNG, JPG, WebP, etc.).");
      return;
    }

    // Validate size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage("Image file size should not exceed 2MB.");
      return;
    }

    setErrorMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setAvatarPreview(result);
      setAvatarDataUrl(result);
      nativeHaptics.light();
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage("Full name is required.");
      return;
    }
    if (!email.trim()) {
      setErrorMessage("Email address is required.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const res = await userProfileApi.updateProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || undefined,
        avatarUrl: avatarDataUrl,
      });

      if (!res.success) {
        setErrorMessage(res.error || "Failed to update profile. Please try again.");
        setIsSaving(false);
        return;
      }

      nativeHaptics.medium();
      onProfileUpdated({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || null,
        avatarUrl: avatarDataUrl,
      });
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || "An unexpected error occurred.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] bg-surface dark:bg-[#1C1425] rounded-2xl shadow-2xl border border-primary/20 overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-primary/10">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[22px]">
              manage_accounts
            </span>
            <h2 className="font-bold text-base text-on-surface">Edit Profile</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Avatar Edit Section */}
          <div className="flex flex-col items-center justify-center space-y-2 pb-1">
            <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Profile Avatar Preview"
                  className="w-20 h-20 rounded-full object-cover ring-4 ring-primary/20 group-hover:ring-primary/40 transition-all shadow-md"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-primary/10 dark:bg-primary-container/40 flex items-center justify-center text-primary dark:text-primary-fixed ring-4 ring-primary/20 group-hover:ring-primary/40 transition-all shadow-md">
                  <span className="material-symbols-outlined text-[40px]">person</span>
                </div>
              )}
              <div className="absolute inset-0 rounded-full bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="material-symbols-outlined text-white text-[22px]">photo_camera</span>
              </div>
              <button
                type="button"
                className="absolute bottom-0 right-0 w-7 h-7 bg-primary text-white rounded-full flex items-center justify-center shadow-md ring-2 ring-surface"
              >
                <span className="material-symbols-outlined text-[16px]">edit</span>
              </button>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            <p className="text-[11px] text-on-surface-variant">Tap avatar to change profile photo</p>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-error-container/40 border border-error/20 text-error text-xs font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">error</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Full Name */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Disha Sharma"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low dark:bg-surface-container/60 border border-primary/20 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Email Address */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. disha@saathsure.app"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low dark:bg-surface-container/60 border border-primary/20 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Phone Number */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-on-surface-variant">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +91 98765 43210"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low dark:bg-surface-container/60 border border-primary/20 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 py-2.5 rounded-full border border-primary/20 text-on-surface text-xs font-bold hover:bg-surface-container transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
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
