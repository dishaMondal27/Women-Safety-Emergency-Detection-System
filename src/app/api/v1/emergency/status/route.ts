import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * GET /api/v1/emergency/status
 * Get the latest active incident strictly scoped to req.userId
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const activeIncident = await prisma.sosIncident.findFirst({
      where: {
        userId,
        status: "ACTIVE",
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      active: !!activeIncident,
      data: activeIncident,
    });
  } catch (error) {
    return NextResponse.json({
      success: true,
      active: false,
      data: null,
    });
  }
}
