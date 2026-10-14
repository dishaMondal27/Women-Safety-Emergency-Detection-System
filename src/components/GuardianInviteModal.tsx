"use client";

import React, { useState } from "react";
import { Check, Copy, MessageCircle, Send, ShieldCheck, X } from "lucide-react";
import { nativeHaptics } from "@/lib/native";

interface GuardianInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  guardianName: string;
  phone: string;
  inviteUrl: string;
  whatsAppUrl?: string;
  smsSent?: boolean;
}

export function GuardianInviteModal({
  isOpen,
  onClose,
  guardianName,
  phone,
  inviteUrl,
  whatsAppUrl,
  smsSent = false,
}: GuardianInviteModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      nativeHaptics.light();
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback if clipboard API is blocked
      const textArea = document.createElement("textarea");
      textArea.value = inviteUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const cleanPhone = phone.replace(/[^0-9]/g, "");
  const defaultWhatsAppUrl =
    whatsAppUrl ||
    `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
      `Hi ${guardianName}, I have added you as my emergency guardian on SaathSure. You will receive live alerts in an emergency. Tap to accept or decline: ${inviteUrl}`
    )}`;

  const handleOpenWhatsApp = () => {
    nativeHaptics.medium();
    window.open(defaultWhatsAppUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#1D1226] text-slate-800 dark:text-slate-100 rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-pink-100 dark:border-pink-900/40 relative animate-in zoom-in-95 duration-150 space-y-4">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Icon */}
        <div className="text-center pt-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-primary to-pink-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-pink-500/25 mb-3">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white">
            {smsSent ? "Invite Dispatched!" : "Invite Guardian"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <strong>{guardianName}</strong> was added to your Emergency Circle.
          </p>
        </div>

        {/* Status Callout */}
        {smsSent ? (
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs text-center font-medium">
            ✓ SMS invitation delivered via Twilio to {phone}.
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs space-y-1">
            <span className="font-bold block flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              Delivery Required
            </span>
            <p className="text-[11px] leading-relaxed">
              Twilio SMS is not configured in your environment. Please share this invitation link directly with {guardianName} so they can tap to Accept:
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5 pt-1">
          {/* WhatsApp Button */}
          <button
            type="button"
            onClick={handleOpenWhatsApp}
            className="w-full py-3.5 px-4 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs shadow-md shadow-[#25D366]/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-white text-[#25D366]" />
            Send invite via WhatsApp
          </button>

          {/* Copy Link Button */}
          <button
            type="button"
            onClick={handleCopyLink}
            className={`w-full py-3 px-4 rounded-2xl border font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer ${
              copied
                ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 text-emerald-700 dark:text-emerald-300"
                : "bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                Copied invite link!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-500" />
                Copy invite link
              </>
            )}
          </button>
        </div>

        {/* Link preview pill */}
        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-500 truncate">
          <span className="truncate pr-2 font-mono">{inviteUrl}</span>
          <span className="text-[10px] uppercase font-bold text-slate-400">Public</span>
        </div>

        {/* Done Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
}
