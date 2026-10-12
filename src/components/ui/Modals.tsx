"use client";

import React, { useEffect } from "react";

export function BottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm transition-opacity">
      <div
        className="w-full max-w-[430px] bg-surface-container-lowest dark:bg-[#1E1329] rounded-t-2xl p-5 shadow-2xl border-t border-primary/20 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-300 pb-safe"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-12 h-1.5 bg-outline-variant/40 rounded-full mx-auto mb-4" />
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-lg text-on-surface">{title}</h3>
            {subtitle && <p className="text-xs text-on-surface-variant mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon = "verified_user",
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 bg-surface-container-low/50 rounded-xl border border-primary/10">
      <div className="w-14 h-14 rounded-full bg-surface-container-high flex items-center justify-center text-primary mb-3 shadow-inner">
        <span className="material-symbols-outlined text-[30px]">{icon}</span>
      </div>
      <h4 className="font-bold text-base text-on-surface">{title}</h4>
      <p className="text-xs text-on-surface-variant max-w-xs mt-1 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-full bg-primary-container text-white font-bold text-xs shadow-sm hover:bg-primary transition-all active:scale-95"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse bg-surface-container-high/60 dark:bg-surface-container/40 rounded-lg ${className}`}
    />
  );
}
