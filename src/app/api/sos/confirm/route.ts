import { NextRequest, NextResponse } from "next/server";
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
  try {
    const body = await req.json();
    const { eventId } = body;
    const event = memoryEmergencyEvents.get(eventId);

    if (!event) {
      return NextResponse.json(
        { success: false, message: "Emergency event not found" },
        { status: 404 }
      );
    }

    event.status = "ACTIVE";
    event.confirmedAt = new Date().toISOString();

    // Invoke central notifyUser utility to dispatch in-app, native FCM push, and Web Push
    await notifyUser(event.userId, "emergency_alert", {
      title: "🚨 SOS Emergency Broadcast Active",
      message: `Emergency SOS confirmed at ${event.address || "Live GPS location"}. Safety circle alerted.`,
      eventId,
      priority: "critical",
      data: {
        latitude: event.latitude,
        longitude: event.longitude,
        batteryLevel: event.batteryLevel,
      },
    });

    // Auto-create live location share link
    const shareUrl = await createEmergencyShareLink(event.userId);

    // Alert all Tier-1 contacts concurrently across SMS, Twilio Voice Call, and Push
    await alertTierContacts({
      eventId,
      userId: event.userId,
      userName: "Disha Sharma",
      tier: 1,
      shareUrl,
      location: {
        latitude: event.latitude || 23.5204,
        longitude: event.longitude || 87.3119,
        address: event.address || undefined,
      },
    });

    // Schedule 2-minute Tier-2 escalation callback via Upstash QStash (never setTimeout)
    await scheduleQStashEscalation(eventId, 2, 120);

    return NextResponse.json({
      success: true,
      message: "Emergency confirmed. Tier-1 contacts alerted concurrently across SMS, Automated Call, and Push.",
      data: {
        event,
        shareUrl,
        notifiedChannels: ["SMS", "VOICE_CALL", "PUSH_NOTIFICATION"],
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Internal server error confirming SOS" },
      { status: 500 }
    );
  }
}
