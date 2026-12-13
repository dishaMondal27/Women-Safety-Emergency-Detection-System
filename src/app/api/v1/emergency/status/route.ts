import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryEmergencyEvents } from "@/lib/store";

export const runtime = "nodejs";

/**
 * GET /api/v1/emergency/status
 * Get the latest active EmergencyEvent or SosIncident strictly scoped to req.userId
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const [activeEvent, activeIncident] = await Promise.all([
      prisma.emergencyEvent.findFirst({
        where: { userId, status: { in: ["active", "pending_grace"] } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.sosIncident.findFirst({
        where: { userId, status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const activeRecord = activeEvent || activeIncident;

    return NextResponse.json({
      success: true,
      active: Boolean(activeRecord),
      data: activeRecord,
    });
  } catch {
    let memActive: any = null;
    for (const evt of Array.from(memoryEmergencyEvents.values())) {
      if (evt.userId === userId && (evt.status === "ACTIVE" || evt.status === "PENDING_GRACE")) {
        memActive = evt;
        break;
      }
    }
    return NextResponse.json({
      success: true,
      active: Boolean(memActive),
      data: memActive,
    });
  }
}
