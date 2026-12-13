import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryEmergencyEvents } from "@/lib/store";
import { notifyUser } from "@/lib/notifications";
import {
  createEmergencyShareLink,
  alertTierContacts,
  scheduleQStashEscalation,
} from "@/lib/alerts";

export const runtime = "nodejs";

/**
 * POST /api/sos/confirm
 * Called when the 5-second grace window expires without cancellation.
 * Triggers notification pipeline to safety circle and emergency authorities.
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const { eventId } = body;

    if (!eventId || typeof eventId !== "string") {
      return NextResponse.json(
        { success: false, message: "eventId is required" },
        { status: 400 }
      );
    }

    // Load from PostgreSQL first so confirmation works across serverless instances
    let dbEvent: any = null;
    try {
      dbEvent = await prisma.emergencyEvent.findUnique({
        where: { id: eventId },
        include: { user: { select: { name: true, email: true } } },
      });
    } catch {}

    const memEvent = memoryEmergencyEvents.get(eventId);

    if (!dbEvent && !memEvent) {
      return NextResponse.json(
        { success: false, message: "Emergency event not found" },
        { status: 404 }
      );
    }

    const ownerId = dbEvent?.userId || memEvent?.userId;
    if (ownerId !== userId) {
      return NextResponse.json(
        { success: false, message: "Forbidden: You do not own this emergency event" },
        { status: 403 }
      );
    }

    const currentStatus = (dbEvent?.status || memEvent?.status || "").toLowerCase();
    if (currentStatus === "false-alarm" || currentStatus === "cancelled" || currentStatus === "resolved") {
      return NextResponse.json(
        { success: false, message: "Emergency event was already cancelled or resolved" },
        { status: 409 }
      );
    }

    // Idempotency guard: if already active/confirmed, avoid duplicate broadcasts
    if (currentStatus === "active" && memEvent?.confirmedAt) {
      return NextResponse.json({
        success: true,
        message: "Emergency already confirmed.",
        data: { event: dbEvent || memEvent },
      });
    }

    if (dbEvent) {
      await prisma.emergencyEvent.update({
        where: { id: eventId },
        data: { status: "active" },
      });
    }

    if (memEvent) {
      memEvent.status = "ACTIVE";
      memEvent.confirmedAt = new Date().toISOString();
    }

    const loc = (dbEvent?.location as any) || memEvent || {};
    const details = (dbEvent?.details as any) || {};
    const userName = dbEvent?.user?.name || auth.user.email.split("@")[0] || "SaathSure User";

    // Invoke central notifyUser utility to dispatch in-app, native FCM push, and Web Push
    await notifyUser(userId, "emergency_alert", {
      title: "🚨 SOS Emergency Broadcast Active",
      message: `Emergency SOS confirmed at ${loc.address || "Live GPS location"}. Safety circle alerted.`,
      eventId,
      priority: "critical",
      data: {
        latitude: loc.latitude,
        longitude: loc.longitude,
        batteryLevel: details.batteryLevel ?? memEvent?.batteryLevel,
      },
    });

    // Auto-create live location share link
    const shareUrl = await createEmergencyShareLink(userId);

    // Alert all Tier-1 contacts concurrently across SMS, Twilio Voice Call, and Push
    await alertTierContacts({
      eventId,
      userId,
      userName,
      tier: 1,
      shareUrl,
      location: {
        latitude: loc.latitude ?? 23.5204,
        longitude: loc.longitude ?? 87.3119,
        address: loc.address || undefined,
      },
    });

    // Schedule 2-minute Tier-2 escalation callback via Upstash QStash (never setTimeout)
    await scheduleQStashEscalation(eventId, 2, 120);

    return NextResponse.json({
      success: true,
      message: "Emergency confirmed. Tier-1 contacts alerted concurrently across SMS, Automated Call, and Push.",
      data: {
        event: dbEvent || memEvent,
        shareUrl,
        notifiedChannels: ["SMS", "VOICE_CALL", "PUSH_NOTIFICATION"],
      },
    });
  } catch (error) {
    console.error("[POST /api/sos/confirm error]:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error confirming SOS" },
      { status: 500 }
    );
  }
}
