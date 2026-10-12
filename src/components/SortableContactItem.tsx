"use client";

import React, { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MoreVertical, Edit2, Trash2, Phone, Shield } from "lucide-react";

export interface Contact {
  id: string;
  name: string;
  phone: string;
  priorityTier: number;
  relation?: string;
  avatarUrl?: string;
  consentStatus?: "pending" | "verified" | "declined" | "opted_out";
}

interface SortableContactItemProps {
  contact: Contact;
  onEdit: (contact: Contact) => void;
  onDelete: (id: string) => void;
}

export function SortableContactItem({
  contact,
  onEdit,
  onDelete,
}: SortableContactItemProps) {
  const [showMenu, setShowMenu] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: contact.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : 1,
  };

  // Avatar initial color palettes
  const initial = contact.name.trim().charAt(0).toUpperCase() || "U";
  const priorityLabels: Record<number, { text: string; bg: string; color: string }> = {
    1: { text: "Tier 1: Instant SOS", bg: "bg-rose-100", color: "text-rose-700" },
    2: { text: "Tier 2: SMS Alert", bg: "bg-amber-100", color: "text-amber-800" },
    3: { text: "Tier 3: Circle Update", bg: "bg-purple-100", color: "text-[#5B2A86]" },
  };

  const badge = priorityLabels[contact.priorityTier] || priorityLabels[1];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative flex items-center justify-between p-3.5 bg-white rounded-2xl border transition-shadow ${
        isDragging
          ? "border-[#5B2A86] shadow-xl"
          : "border-[#EADDF5] shadow-card hover:border-[#D5C2ED]"
      }`}
    >
      <div className="flex items-center space-x-3 flex-1 min-w-0">
        {/* Drag handle */}
        <button
          {...attributes}
          {...listeners}
          title="Drag to reorder priority"
          aria-label="Drag to reorder"
          className="text-[#73648B] hover:text-[#5B2A86] cursor-grab active:cursor-grabbing p-1 -ml-1 touch-none"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        {/* Avatar circle / initials */}
        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#5B2A86] to-[#B15CBE] text-white flex items-center justify-center font-bold text-sm shadow-sm flex-shrink-0">
          {initial}
        </div>

        {/* Contact info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center space-x-2">
            <h4 className="font-bold text-sm text-[#2B2140] truncate">
              {contact.name}
            </h4>
            {contact.relation && (
              <span className="text-[10px] text-[#73648B] font-medium truncate">
                • {contact.relation}
              </span>
            )}
          </div>
          <div className="text-xs text-[#73648B] flex items-center space-x-1 mt-0.5">
            <Phone className="w-3 h-3 text-[#B15CBE]" />
            <span>{contact.phone}</span>
          </div>
          <div className="mt-1 flex items-center space-x-1.5 flex-wrap gap-y-1">
            <span
              className={`inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full ${badge.bg} ${badge.color}`}
            >
              {badge.text}
            </span>

            {/* Contact Consent Badge: Verified vs Unverified Warning */}
            {contact.consentStatus === "pending" ? (
              <span className="inline-flex items-center text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                ⚠️ Unverified (Invite Sent)
              </span>
            ) : contact.consentStatus === "declined" ? (
              <span className="inline-flex items-center text-[9px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                Declined
              </span>
            ) : (
              <span className="inline-flex items-center text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                ✓ Verified
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Three dots menu */}
      <div className="relative">
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#73648B] hover:bg-[#F3EAFB] hover:text-[#5B2A86] transition"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {showMenu && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowMenu(false)}
            />
            <div className="absolute right-0 top-9 w-32 bg-white rounded-xl shadow-xl border border-[#EADDF5] py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
              <button
                onClick={() => {
                  setShowMenu(false);
                  onEdit(contact);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-[#2B2140] hover:bg-[#FAF6FD] flex items-center space-x-2 font-medium"
              >
                <Edit2 className="w-3.5 h-3.5 text-[#5B2A86]" />
                <span>Edit</span>
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  onDelete(contact.id);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 flex items-center space-x-2 font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
