import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { memoryEmergencyEvents } from "@/lib/store";

export const runtime = "nodejs";

/**
 * POST /api/sos/cancel
 * Cancel/false-alarm during grace window or active emergency.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { eventId, reason } = body;
    const event = memoryEmergencyEvents.get(eventId);

    if (event) {
      event.status = "CANCELLED";
    }

    try {
      await prisma.sosIncident.updateMany({
        where: { id: eventId },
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
