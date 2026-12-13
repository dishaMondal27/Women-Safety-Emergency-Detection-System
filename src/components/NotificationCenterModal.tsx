"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { NotificationItem } from "@/lib/mock";
import { nativeHaptics } from "@/lib/native";
import { notificationsApi } from "@/lib/api";

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function renderMessageWithLinks(text: string): React.ReactNode {
  const parts = text.split(URL_REGEX);
  return parts.map((part, idx) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      const match = part.match(/^(https?:\/\/[^\s]*[^\s.,!?;:)\]])([.,!?;:)\]]*)$/);
      const url = match ? match[1] : part;
      const trailing = match ? match[2] : "";
      return (
        <React.Fragment key={idx}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-primary dark:text-primary-fixed underline break-all font-medium hover:opacity-80"
          >
            {url}
          </a>
          {trailing}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function getCategoryStyle(type: NotificationItem["type"]): {
  icon: string;
  badgeClass: string;
} {
  switch (type) {
    case "alert":
      return {
        icon: "sos",
        badgeClass: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
      };
    case "checkin":
      return {
        icon: "verified_user",
        badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      };
    case "circle":
      return {
        icon: "diversity_1",
        badgeClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
      };
    default:
      return {
        icon: "notifications",
        badgeClass: "bg-primary/15 text-primary dark:text-primary-fixed",
      };
  }
}

export function NotificationCenterModal({
  onClose,
  onNotificationsRead,
}: {
  onClose: () => void;
  onNotificationsRead?: (remainingUnread?: number) => void;
}) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const onNotificationsReadRef = useRef(onNotificationsRead);
  onNotificationsReadRef.current = onNotificationsRead;

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await notificationsApi.getAll();
    if (res.error) {
      setError(res.error);
      setNotifications([]);
    } else {
      setNotifications(res.items);
      onNotificationsReadRef.current?.(res.unreadCount);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const unreadItemsCount = notifications.filter((n) => n.unread).length;

  const handleMarkAllRead = async () => {
    if (unreadItemsCount === 0 || markingAll) return;
    nativeHaptics.light();
    setMarkingAll(true);
    const ok = await notificationsApi.markAsRead(undefined, true);
    if (ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
      onNotificationsReadRef.current?.(0);
    }
    setMarkingAll(false);
  };

  const handleMarkSingleRead = async (notif: NotificationItem) => {
    if (!notif.unread) return;
    nativeHaptics.light();
    const ok = await notificationsApi.markAsRead(notif.id, false);
    if (ok) {
      setNotifications((prev) => {
        const updated = prev.map((n) =>
          n.id === notif.id ? { ...n, unread: false } : n
        );
        const remaining = updated.filter((n) => n.unread).length;
        onNotificationsReadRef.current?.(remaining);
        return updated;
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[430px] bg-surface-container-lowest dark:bg-[#1E1329] rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl border-t sm:border border-primary/20 max-h-[85vh] flex flex-col space-y-4 pb-safe animate-in slide-in-from-bottom duration-300">
        <div className="w-12 h-1.5 bg-outline-variant/40 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[22px]">
              notifications
            </span>
            <h2 className="text-base font-bold text-on-surface">Notifications</h2>
            {unreadItemsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary dark:text-primary-fixed text-[10px] font-bold">
                {unreadItemsCount} new
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unreadItemsCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markingAll}
                className="px-2.5 py-1 rounded-full bg-primary/10 hover:bg-primary/20 text-primary dark:text-primary-fixed text-[11px] font-bold transition-colors disabled:opacity-60"
              >
                {markingAll ? "Marking..." : "Mark all read"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                nativeHaptics.light();
                onClose();
              }}
              aria-label="Close"
              className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            <div className="h-16 rounded-xl bg-surface-container-high/60 dark:bg-surface-container/40 animate-pulse" />
            <div className="h-16 rounded-xl bg-surface-container-high/60 dark:bg-surface-container/40 animate-pulse" />
          </div>
        ) : error ? (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <span className="material-symbols-outlined text-[26px]">error_outline</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-on-surface">Could not load notifications</p>
              <p className="text-xs text-on-surface-variant max-w-xs">{error}</p>
            </div>
            <button
              type="button"
              onClick={fetchNotifications}
              className="px-4 py-1.5 rounded-full bg-primary text-white text-xs font-bold hover:opacity-90 transition-opacity"
            >
              Retry
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-2.5">
            <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant">
              <span className="material-symbols-outlined text-[26px]">notifications_off</span>
            </div>
            <p className="text-sm font-bold text-on-surface">No notifications yet</p>
            <p className="text-xs text-on-surface-variant max-w-xs">
              You will receive updates here when guardians accept your invite or when safety alerts are triggered.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 overflow-y-auto max-h-[60vh] pr-0.5">
            {notifications.map((notif) => {
              const cat = getCategoryStyle(notif.type);
              return (
                <div
                  key={notif.id}
                  onClick={() => handleMarkSingleRead(notif)}
                  role={notif.unread ? "button" : undefined}
                  tabIndex={notif.unread ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (notif.unread && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      handleMarkSingleRead(notif);
                    }
                  }}
                  className={`p-3.5 rounded-xl border transition-all ${
                    notif.unread
                      ? "bg-primary/[0.06] dark:bg-primary/15 border-primary/25 cursor-pointer hover:border-primary/40"
                      : "bg-surface-container-lowest dark:bg-[#1E1329] border-primary/10"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${cat.badgeClass}`}
                    >
                      <span className="material-symbols-outlined text-[16px]">{cat.icon}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-on-surface flex items-center gap-1.5 min-w-0 break-words">
                          {notif.unread && (
                            <span
                              aria-label="Unread"
                              className="w-2 h-2 rounded-full bg-primary shrink-0"
                            />
                          )}
                          <span>{notif.title}</span>
                        </h4>
                        <span className="text-[10px] text-on-surface-variant whitespace-nowrap shrink-0">
                          {notif.time}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                        {renderMessageWithLinks(notif.message)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
