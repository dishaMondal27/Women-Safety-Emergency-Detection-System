"use client";

import React, { useEffect, useState } from "react";

function getInitials(name?: string): string {
  const parts = (name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function TopBar({
  onProfileClick,
  onNotificationClick,
  unreadCount = 0,
  isShieldActive = true,
  avatarUrl,
  userName,
  isLoading = false,
}: {
  onProfileClick?: () => void;
  onNotificationClick?: () => void;
  unreadCount?: number;
  isShieldActive?: boolean;
  avatarUrl?: string;
  userName?: string;
  isLoading?: boolean;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const cleanAvatarUrl = avatarUrl?.trim() || "";
  const initials = getInitials(userName);
  return (
    <header className="fixed top-0 w-full max-w-[430px] z-40 pt-safe bg-surface/90 dark:bg-[#150D1E]/90 backdrop-blur-xl shadow-header border-b border-primary/5">
      <div className="h-16 px-4 flex items-center justify-between">
        {/* Brand identity */}
        <div className="flex items-center gap-2.5">
          <img
            alt="SaathSure Brand Logo"
            className="h-8 w-auto object-contain"
            src="/brand/logo.svg"
          />
        </div>

        {/* Shield active pill */}
        <div className="flex items-center gap-1.5 bg-surface-container-high/90 dark:bg-surface-container px-3 py-1 rounded-full shadow-pill">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs text-primary dark:text-primary-fixed font-bold">
            {isShieldActive ? "Shield Active" : "Standby"}
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {onNotificationClick && (
            <button
              onClick={onNotificationClick}
              aria-label="Notifications"
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-primary dark:text-primary-fixed hover:bg-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-[22px]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-tertiary-container text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          )}

          {isLoading ? (
            <div
              data-testid="profile-skeleton"
              className="w-10 h-10 rounded-full bg-surface-container-high dark:bg-surface-container animate-pulse border border-primary/10"
              aria-label="Loading profile"
            />
          ) : (
            <button
              onClick={onProfileClick}
              aria-label="User Profile"
              className="w-10 h-10 rounded-full flex items-center justify-center p-0.5 ring-2 ring-primary/20 hover:ring-primary transition-all duration-200 overflow-hidden"
            >
              {cleanAvatarUrl && !imgError ? (
                <img
                  alt={userName ? `${userName} Profile` : "Profile"}
                  className="w-full h-full rounded-full object-cover"
                  src={cleanAvatarUrl}
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full rounded-full bg-primary/10 dark:bg-primary-container/40 flex items-center justify-center text-primary dark:text-primary-fixed font-bold text-xs">
                  {initials || (
                    <span className="material-symbols-outlined text-[20px]">person</span>
                  )}
                </div>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function BottomTabBar({
  activeTab,
  onTabChange,
  onSosTrigger,
}: {
  activeTab: "home" | "live-share" | "circle" | "tools" | "tips";
  onTabChange: (tab: "home" | "live-share" | "circle" | "tools" | "tips") => void;
  onSosTrigger: () => void;
}) {
  return (
    <nav className="fixed bottom-0 w-full max-w-[430px] z-40 pb-safe bg-surface/90 dark:bg-[#150D1E]/90 backdrop-blur-xl shadow-bottomNav border-t border-primary/10">
      <div className="h-18 px-2 flex items-center justify-around">
        {/* Home */}
        <button
          onClick={() => onTabChange("home")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] transition-colors ${
            activeTab === "home" ? "text-primary dark:text-primary-fixed font-bold" : "text-on-surface-variant"
          }`}
        >
          <span
            className={`material-symbols-outlined text-[24px] ${
              activeTab === "home" ? "fill-icon" : ""
            }`}
          >
            shield
          </span>
          <span className="text-[11px] mt-0.5 font-semibold">Home</span>
        </button>

        {/* Live Share */}
        <button
          onClick={() => onTabChange("live-share")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] transition-colors ${
            activeTab === "live-share" ? "text-primary dark:text-primary-fixed font-bold" : "text-on-surface-variant"
          }`}
        >
          <span
            className={`material-symbols-outlined text-[24px] ${
              activeTab === "live-share" ? "fill-icon" : ""
            }`}
          >
            near_me
          </span>
          <span className="text-[11px] mt-0.5 font-semibold">Live Share</span>
        </button>

        {/* Floating Centered Instant Emergency Trigger */}
        <div className="flex items-center justify-center -mt-6">
          <button
            onClick={onSosTrigger}
            aria-label="Instant Emergency Trigger"
            className="w-14 h-14 rounded-full bg-gradient-to-tr from-tertiary-container via-error to-[#B15CBE] shadow-[0_0_20px_rgba(139,0,26,0.4)] flex items-center justify-center text-white hover:scale-105 active:scale-95 transition-all ring-4 ring-surface"
          >
            <span className="material-symbols-outlined text-[28px] font-bold">sos</span>
          </button>
        </div>

        {/* Circle */}
        <button
          onClick={() => onTabChange("circle")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] transition-colors ${
            activeTab === "circle" ? "text-primary dark:text-primary-fixed font-bold" : "text-on-surface-variant"
          }`}
        >
          <span
            className={`material-symbols-outlined text-[24px] ${
              activeTab === "circle" ? "fill-icon" : ""
            }`}
          >
            diversity_1
          </span>
          <span className="text-[11px] mt-0.5 font-semibold">Circle</span>
        </button>

        {/* Tools */}
        <button
          onClick={() => onTabChange("tools")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] transition-colors ${
            activeTab === "tools" ? "text-primary dark:text-primary-fixed font-bold" : "text-on-surface-variant"
          }`}
        >
          <span
            className={`material-symbols-outlined text-[24px] ${
              activeTab === "tools" ? "fill-icon" : ""
            }`}
          >
            tune
          </span>
          <span className="text-[11px] mt-0.5 font-semibold">Tools</span>
        </button>
      </div>
    </nav>
  );
}
