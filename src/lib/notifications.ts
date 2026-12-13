import { prisma } from "./prisma";
import {
  memoryNotifications,
  memoryDeviceTokens,
  MemoryNotification,
} from "./store";

export interface NotificationPayload {
  title: string;
  message: string;
  eventId?: string;
  priority?: "low" | "normal" | "high" | "critical";
  data?: Record<string, any>;
}

export interface NotifyResult {
  notificationId: string;
  inAppSaved: boolean;
  nativePushSentCount: number;
  webPushSentCount: number;
}

const FCM_SERVER_KEY = process.env.FCM_SERVER_KEY?.trim();

/**
 * Server utility notifyUser(userId, type, payload)
 * 1. Persists an in-app Notification record in PostgreSQL / memory fallback
 * 2. Fetches user's active DeviceTokens (android, ios, web)
 * 3. Dispatches real FCM push when FCM_SERVER_KEY is configured
 * 4. Logs simulation clearly when push credentials are unconfigured
 */
export async function notifyUser(
  userId: string,
  type: string,
  titleOrPayload: string | NotificationPayload,
  message?: string
): Promise<NotifyResult> {
  const notificationId = "notif-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7);
  const now = new Date();

  let title = "";
  let bodyMessage = "";
  let payload: NotificationPayload = { title: "", message: "" };

  if (typeof titleOrPayload === "string") {
    title = titleOrPayload;
    bodyMessage = message || "";
    payload = { title, message: bodyMessage };
  } else {
    payload = titleOrPayload;
    title = payload.title || "";
    bodyMessage = payload.message || "";
  }

  // 1. Store in-app Notification
  let inAppSaved = false;
  try {
    await prisma.notification.create({
      data: {
        id: notificationId,
        userId,
        type,
        title,
        message: bodyMessage,
        payload: payload as any,
        createdAt: now,
      } as any,
    });
    inAppSaved = true;
  } catch {
    const userNotifs = memoryNotifications.get(userId) || [];
    const newEntry: MemoryNotification = {
      id: notificationId,
      userId,
      type,
      title,
      message: bodyMessage,
      payload,
      readAt: null,
      createdAt: now.toISOString(),
    };
    userNotifs.unshift(newEntry);
    memoryNotifications.set(userId, userNotifs);
    inAppSaved = true;
  }

  // 2. Fetch DeviceTokens
  let tokens: Array<{ platform: string; token: string }> = [];
  try {
    const dbTokens = await prisma.deviceToken.findMany({
      where: { userId },
      select: { platform: true, token: true },
    });
    tokens = dbTokens;
  } catch {
    const memTokens = memoryDeviceTokens.get(userId) || [];
    tokens = memTokens.map((t) => ({ platform: t.platform, token: t.token }));
  }

  // 3. Dispatch to device tokens
  let nativePushSentCount = 0;
  const webPushSentCount = 0;

  for (const dt of tokens) {
    if (dt.platform === "android" || dt.platform === "ios") {
      if (FCM_SERVER_KEY) {
        try {
          const fcmRes = await fetch("https://fcm.googleapis.com/fcm/send", {
            method: "POST",
            headers: {
              Authorization: `key=${FCM_SERVER_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              to: dt.token,
              priority: payload.priority === "critical" || payload.priority === "high" ? "high" : "normal",
              notification: {
                title,
                body: bodyMessage,
              },
              data: {
                eventId: payload.eventId || "",
                type,
                priority: payload.priority || "high",
                ...(payload.data || {}),
              },
            }),
          });
          if (fcmRes.ok) {
            nativePushSentCount++;
          } else {
            console.warn(`[notifyUser:FCM] Dispatch failed (${fcmRes.status}) for ${dt.platform}`);
          }
        } catch (err: any) {
          console.warn(`[notifyUser:FCM] Network error:`, err?.message || err);
        }
      } else {
        console.log(`[notifyUser:FCM Simulation] FCM_SERVER_KEY unset; skipping live push for ${dt.platform}`);
      }
    } else if (dt.platform === "web") {
      console.log(`[notifyUser:WebPush Simulation] In-app notification saved; WebPush VAPID transport not configured.`);
    }
  }

  return {
    notificationId,
    inAppSaved,
    nativePushSentCount,
    webPushSentCount,
  };
}
