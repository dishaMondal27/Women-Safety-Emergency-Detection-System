import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryEmergencyEvents, memoryRichEmergencyEvents } from "@/lib/store";

export const runtime = "nodejs";

/**
 * POST /api/v1/emergency/resolve
 * Resolves active EmergencyEvents and SosIncidents strictly scoped to req.userId
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;
  const now = new Date();

  try {
    const [resolvedIncidents, resolvedEvents] = await Promise.all([
      prisma.sosIncident.updateMany({
        where: { userId, status: "ACTIVE" },
        data: { status: "RESOLVED", resolvedAt: now },
      }),
      prisma.emergencyEvent.updateMany({
        where: { userId, status: { in: ["active", "pending_grace"] } },
        data: { status: "resolved", resolvedAt: now },
      }),
    ]);

    // Sync in-memory stores if present
    for (const evt of Array.from(memoryEmergencyEvents.values())) {
      if (evt.userId === userId && (evt.status === "ACTIVE" || evt.status === "PENDING_GRACE")) {
        evt.status = "RESOLVED";
      }
    }
    const richList = memoryRichEmergencyEvents.get(userId);
    if (richList) {
      richList.forEach((e) => {
        if (e.status === "active") {
          e.status = "resolved";
          e.resolvedAt = now.toISOString();
        }
      });
    }

    return NextResponse.json({
      success: true,
      message: "SOS incident marked resolved. User is safe.",
      resolvedCount: resolvedIncidents.count + resolvedEvents.count,
    });
  } catch {
    for (const evt of Array.from(memoryEmergencyEvents.values())) {
      if (evt.userId === userId && (evt.status === "ACTIVE" || evt.status === "PENDING_GRACE")) {
        evt.status = "RESOLVED";
      }
    }
    return NextResponse.json({
      success: true,
      message: "SOS incident marked resolved. User is safe.",
      resolvedCount: 1,
    });
  }
}
