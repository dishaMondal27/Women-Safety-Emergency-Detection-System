"use client";

import React, { useState, useEffect } from "react";
import { NotificationItem } from "@/lib/mock";
import { nativeHaptics } from "@/lib/native";
import { notificationsApi } from "@/lib/api";

export function NotificationCenterModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    notificationsApi.getAll().then((res) => {
      if (isMounted) setNotifications(res.items);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleMarkAsRead = async (id: string) => {
    nativeHaptics.light();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
    await notificationsApi.markAsRead(id);
  };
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

        <div className="space-y-2.5 overflow-y-auto">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              onClick={() => notif.unread && handleMarkAsRead(notif.id)}
              className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                notif.unread
                  ? "bg-surface-container-low/80 dark:bg-surface-container/60 border-primary/20"
                  : "bg-surface-container-lowest dark:bg-[#1E1329] border-primary/5 opacity-80"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                  {notif.unread && (
                    <span className="w-2 h-2 rounded-full bg-secondary flex-shrink-0" />
                  )}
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
      </div>
    </div>
  );
}
