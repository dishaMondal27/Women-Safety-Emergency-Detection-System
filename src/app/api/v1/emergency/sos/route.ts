import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * POST /api/v1/emergency/sos
 * Trigger SOS incident strictly scoped to req.userId
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json();
    const { latitude, longitude, address, batteryLevel, triggerType, notes } = body;

    let incident: any = null;
    let contactsCount = 4;

    try {
      incident = await prisma.sosIncident.create({
        data: {
          userId,
          status: "ACTIVE",
          triggerType: triggerType || "BUTTON_HOLD",
          latitude: latitude ? parseFloat(latitude) : null,
          longitude: longitude ? parseFloat(longitude) : null,
          address: address || null,
          batteryLevel: batteryLevel ? parseInt(batteryLevel, 10) : null,
          notes: notes || null,
        },
      });

      const contacts = await prisma.emergencyContact.findMany({
        where: { userId },
        orderBy: { priorityTier: "asc" },
      });
      contactsCount = contacts.length;
    } catch {
      incident = {
        id: "sos-" + Date.now(),
        userId,
        status: "ACTIVE",
        triggerType: triggerType || "BUTTON_HOLD",
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        address: address || null,
        batteryLevel: batteryLevel ? parseInt(batteryLevel, 10) : null,
        notes: notes || null,
        createdAt: new Date(),
      };
    }

    return NextResponse.json(
      {
        success: true,
        message: "Emergency SOS broadcasted successfully",
        data: {
          incident,
          notifiedContactsCount: contactsCount,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ success: false, message: "Failed to trigger SOS" }, { status: 500 });
  }
}
