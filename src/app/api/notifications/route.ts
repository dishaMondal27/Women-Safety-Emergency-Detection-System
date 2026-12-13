import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, isFullUnlockSession } from "@/lib/auth";
import {
  getUserMemoryNotifications,
  memoryNotifications,
  MemoryNotification,
} from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/notifications
 * Retrieves all notifications for the user, ordered by most recent
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const isUnlocked = isFullUnlockSession(req, userId);

    let rawNotifications: any[] = [];

    try {
      rawNotifications = await prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
    } catch {
      // In-memory fallback
      rawNotifications = getUserMemoryNotifications(userId);
    }

    // Filter out notifications related to silent / duress events when unlocked is false
    const filteredNotifications = rawNotifications.filter((n) => {
      if (!isUnlocked) {
        // If notification title, body, or payload contains duress or silent markers, hide it
        const text = `${n.title || ""} ${n.message || n.body || ""} ${JSON.stringify(n.payload || {})}`.toLowerCase();
        if (text.includes("duress") || text.includes("silent alert") || text.includes("isSilent\":true")) {
          return false;
        }
      }
      return true;
    });

    const unreadCount = filteredNotifications.filter((n) => !n.readAt).length;

    return NextResponse.json({
      success: true,
      data: filteredNotifications,
      unreadCount,
      isUnlocked,
    });
  } catch (error) {
    console.error("[GET /api/notifications] error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch notifications" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/notifications
 * Marks notifications as read (either single notification by id or all)
 */
export async function PATCH(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json().catch(() => ({}));
    const { notificationId, markAll } = body;
    const now = new Date();

    if (markAll) {
      try {
        await prisma.notification.updateMany({
          where: { userId, readAt: null },
          data: { readAt: now },
        });
      } catch {
        const list = getUserMemoryNotifications(userId);
        list.forEach((n) => {
          if (!n.readAt) n.readAt = now.toISOString();
        });
        memoryNotifications.set(userId, list);
      }
      return NextResponse.json({ success: true, message: "All notifications marked as read" });
    }

    if (notificationId) {
      try {
        await prisma.notification.updateMany({
          where: { id: notificationId, userId },
          data: { readAt: now },
        });
      } catch {
        const list = getUserMemoryNotifications(userId);
        const item = list.find((n) => n.id === notificationId);
        if (item) item.readAt = now.toISOString();
        memoryNotifications.set(userId, list);
      }
      return NextResponse.json({ success: true, message: "Notification marked as read" });
    }

    return NextResponse.json(
      { success: false, message: "Specify notificationId or markAll: true" },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update notification status" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return PATCH(req);
}

