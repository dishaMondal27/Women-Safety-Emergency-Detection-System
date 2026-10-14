"use client";

import React, { useState, useEffect } from "react";
import { X, User, Phone, Users, ShieldAlert } from "lucide-react";
import { Contact } from "./SortableContactItem";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (contactData: Omit<Contact, "id"> & { id?: string }) => void;
  initialContact?: Contact | null;
}

export function ContactModal({
  isOpen,
  onClose,
  onSave,
  initialContact,
}: ContactModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState("Mother");
  const [priorityTier, setPriorityTier] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialContact) {
      setName(initialContact.name);
      setPhone(initialContact.phone);
      setRelation(initialContact.relation || "Mother");
      setPriorityTier(initialContact.priorityTier || 1);
    } else {
      setName("");
      setPhone("");
      setRelation("Mother");
      setPriorityTier(1);
    }
    setError("");
  }, [initialContact, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter contact name");
      return;
    }
    if (!phone.trim()) {
      setError("Please enter phone number");
      return;
    }

    onSave({
      id: initialContact?.id,
      name: name.trim(),
      phone: phone.trim(),
      relation: relation.trim(),
      priorityTier,
      consentStatus: initialContact?.consentStatus || "pending",
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-[#EADDF5] animate-in zoom-in-95 duration-150 relative">
        <div className="flex items-center justify-between pb-3 border-b border-[#FAF6FD]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-[#5B2A86]/10 flex items-center justify-center text-[#5B2A86]">
              <User className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-base text-[#2B2140]">
              {initialContact ? "Edit Safety Contact" : "Add Emergency Contact"}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#73648B] hover:bg-[#FAF6FD]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#2B2140] mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Mom / Priya Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6FD] border border-[#EADDF5] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#2B2140] mb-1">
              Phone Number *
            </label>
            <input
              type="tel"
              required
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6FD] border border-[#EADDF5] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#2B2140] mb-1">
              Relation / Note
            </label>
            <select
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6FD] border border-[#EADDF5] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140]"
            >
              <option value="Mother">Mother</option>
              <option value="Father">Father</option>
              <option value="Sister">Sister</option>
              <option value="Brother">Brother</option>
              <option value="Partner">Partner / Spouse</option>
              <option value="Friend">Friend</option>
              <option value="Roommate">Roommate</option>
              <option value="Colleague">Colleague</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#2B2140] mb-1">
              Priority Tier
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
                      : "border-[#EADDF5] bg-[#FAF6FD] text-[#2B2140] hover:bg-[#F3EAFB]"
                  }`}
                >
                  <div className="font-bold">{t.label}</div>
                  <div className="text-[9px] opacity-80 mt-0.5">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* SMS / WhatsApp Consent Notice */}
          <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-[11px] text-[#5B2A86] dark:text-[#DC96E6] space-y-1">
            <span className="font-bold block">📩 Guardian Invitation Delivery</span>
            <p className="opacity-90 leading-relaxed text-[10px]">
              When added, an invitation link will be created. If Twilio SMS is configured, it sends by text; otherwise, you can instantly share via WhatsApp or copy the link so they can tap to Accept or Decline.
            </p>
          </div>

          <div className="pt-2 flex space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-[#EADDF5] text-[#73648B] font-semibold hover:bg-[#FAF6FD]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-[#5B2A86] text-white font-bold hover:bg-[#431C64] transition shadow-md"
            >
              {initialContact ? "Update" : "Save Contact"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
