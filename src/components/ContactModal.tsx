"use client";

import React, { useState, useEffect } from "react";
import { X, User } from "lucide-react";
import { Contact } from "./SortableContactItem";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (contactData: Omit<Contact, "id"> & { id?: string }) => void;
  initialContact?: Contact | null;
}

const RELATION_PRESETS = [
  "Mother",
  "Father",
  "Sister",
  "Brother",
  "Partner / Spouse",
  "Friend",
  "Roommate",
  "Colleague",
  "Other",
];

export function ContactModal({
  isOpen,
  onClose,
  onSave,
  initialContact,
}: ContactModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState("");
  const [customRelation, setCustomRelation] = useState("");
  const [priorityTier, setPriorityTier] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialContact) {
      setName(initialContact.name || "");
      setPhone(initialContact.phone || "");
      const rel = initialContact.relation || "";
      if (!rel || RELATION_PRESETS.includes(rel)) {
        setRelation(rel);
        setCustomRelation("");
      } else {
        setRelation("Other");
        setCustomRelation(rel);
      }
      setPriorityTier(initialContact.priorityTier || 1);
    } else {
      setName("");
      setPhone("");
      setRelation("");
      setCustomRelation("");
      setPriorityTier(1);
    }
    setError("");
  }, [initialContact, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Please enter the guardian's full name (at least 2 characters)");
      return;
    }
    const cleanDigits = phone.replace(/\D/g, "");
    if (cleanDigits.length < 7) {
      setError("Please enter a valid phone number");
      return;
    }

    const finalRelation =
      relation === "Other" ? customRelation.trim() || "Guardian" : relation.trim();

    onSave({
      id: initialContact?.id,
      name: name.trim(),
      phone: phone.trim(),
      relation: finalRelation || undefined,
      priorityTier,
      consentStatus: initialContact?.consentStatus || "pending",
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#1E1329] rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-[#EADDF5] dark:border-[#3A2254] animate-in zoom-in-95 duration-150 relative">
        <div className="flex items-center justify-between pb-3 border-b border-[#FAF6FD] dark:border-[#3A2254]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-[#5B2A86]/10 dark:bg-primary-container/40 flex items-center justify-center text-[#5B2A86] dark:text-primary-fixed">
              <User className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-base text-[#2B2140] dark:text-white">
              {initialContact ? "Edit Safety Contact" : "Add Emergency Guardian"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#73648B] dark:text-[#A798C0] hover:bg-[#FAF6FD] dark:hover:bg-[#2D1B42]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#2B2140] dark:text-[#F8EDFF] mb-1">
              Guardian Name *
            </label>
            <input
              type="text"
              required
              placeholder="Enter guardian's name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6FD] dark:bg-[#150D1E] border border-[#EADDF5] dark:border-[#3A2254] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#2B2140] dark:text-[#F8EDFF] mb-1">
              Phone Number *
            </label>
            <input
              type="tel"
              required
              placeholder="e.g. +91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6FD] dark:bg-[#150D1E] border border-[#EADDF5] dark:border-[#3A2254] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#2B2140] dark:text-[#F8EDFF] mb-1">
              Relationship (Optional)
            </label>
            <select
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6FD] dark:bg-[#150D1E] border border-[#EADDF5] dark:border-[#3A2254] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white"
            >
              <option value="">Select relationship...</option>
              {RELATION_PRESETS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            {relation === "Other" && (
              <input
                type="text"
                placeholder="Type custom relationship (e.g. Neighbor)"
                value={customRelation}
                onChange={(e) => setCustomRelation(e.target.value)}
                className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6FD] dark:bg-[#150D1E] border border-[#EADDF5] dark:border-[#3A2254] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white"
              />
            )}
          </div>

          <div>
            <label className="block font-semibold text-[#2B2140] dark:text-[#F8EDFF] mb-1">
              Alert Priority Tier
            </label>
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
                      ? "border-[#5B2A86] bg-[#5B2A86] text-white font-bold shadow"
                      : "border-[#EADDF5] dark:border-[#3A2254] bg-[#FAF6FD] dark:bg-[#150D1E] text-[#2B2140] dark:text-[#F8EDFF] hover:bg-[#F3EAFB] dark:hover:bg-[#2A1C3D]"
                  }`}
                >
                  <div className="font-bold">{t.label}</div>
                  <div className="text-[9px] opacity-80 mt-0.5">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-[11px] text-[#5B2A86] dark:text-[#DC96E6] space-y-1">
            <span className="font-bold block">Guardian Consent Link</span>
            <p className="opacity-90 leading-relaxed text-[10px]">
              After saving, you can share an invite link via SMS, WhatsApp, or Copy Link so your guardian can verify and accept alerts.
            </p>
          </div>

          <div className="pt-2 flex space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-[#EADDF5] dark:border-[#3A2254] text-[#73648B] dark:text-[#A798C0] font-semibold hover:bg-[#FAF6FD] dark:hover:bg-[#2A1C3D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-[#5B2A86] text-white font-bold hover:bg-[#431C64] transition shadow-md"
            >
              {initialContact ? "Update" : "Save Guardian"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
