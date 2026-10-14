"use client";

import React, { useState, useEffect } from "react";
import { NotificationItem } from "@/lib/mock";
import { nativeHaptics } from "@/lib/native";
import { notificationsApi } from "@/lib/api";

export function NotificationCenterModal({
  onClose,
  onNotificationsRead,
}: {
  onClose: () => void;
  onNotificationsRead?: () => void;
}) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    notificationsApi.getAll().then(async (res) => {
      if (isMounted) {
        setNotifications(res.items);
        setLoading(false);
      }
      // If there were any unread notifications, mark them read immediately upon opening
      if (res.unreadCount > 0) {
        await notificationsApi.markAsRead(undefined, true);
        if (isMounted) {
          onNotificationsRead?.();
        }
      }
    }).catch(() => {
      if (isMounted) {
        setNotifications([]);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [onNotificationsRead]);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[430px] bg-surface-container-lowest dark:bg-[#1E1329] rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl border-t sm:border border-primary/20 max-h-[85vh] flex flex-col space-y-4 pb-safe animate-in slide-in-from-bottom duration-300">
        <div className="w-12 h-1.5 bg-outline-variant/40 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary dark:text-primary-fixed text-[22px]">
              notifications
            </span>
            <h2 className="text-base font-bold text-on-surface">Notifications</h2>
          </div>
          <button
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

        {loading ? (
          <div className="space-y-3 py-4">
            <div className="h-16 rounded-xl bg-surface-container-high/60 dark:bg-surface-container/40 animate-pulse" />
            <div className="h-16 rounded-xl bg-surface-container-high/60 dark:bg-surface-container/40 animate-pulse" />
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
          <div className="space-y-2.5 overflow-y-auto max-h-[60vh]">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className="p-3.5 rounded-xl border transition-all bg-surface-container-lowest dark:bg-[#1E1329] border-primary/10"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                    <span>{notif.title}</span>
                  </h4>
                  <span className="text-[10px] text-on-surface-variant whitespace-nowrap">
                    {notif.time}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                  {notif.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
