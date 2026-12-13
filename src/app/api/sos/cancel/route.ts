import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryEmergencyEvents } from "@/lib/store";

export const runtime = "nodejs";

/**
 * POST /api/sos/cancel
 * Cancel/false-alarm during grace window or active emergency.
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const { eventId, reason } = body;
    const event = memoryEmergencyEvents.get(eventId);

    if (event && event.userId !== userId) {
      return NextResponse.json(
        { success: false, message: "Forbidden: You do not own this emergency event" },
        { status: 403 }
      );
    }

    if (event) {
      event.status = "CANCELLED";
    }

    try {
      await prisma.emergencyEvent.updateMany({
        where: { id: eventId, userId },
        data: { status: "false-alarm", resolvedAt: new Date() },
      });
    } catch {}

    try {
      await prisma.sosIncident.updateMany({
        where: { id: eventId, userId },
        data: { status: "CANCELLED", notes: reason || "User marked as false alarm" },
      });
    } catch {}

    return NextResponse.json({
      success: true,
      message: "Emergency event cancelled. No distress signal dispatched.",
      data: { eventId, status: "CANCELLED" },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Internal server error cancelling SOS" },
      { status: 500 }
    );
  }
}
