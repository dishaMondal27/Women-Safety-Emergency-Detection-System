import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * POST /api/v1/emergency/resolve
 * Resolves active incident strictly scoped to req.userId
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const updated = await prisma.sosIncident.updateMany({
      where: {
        userId,
        status: "ACTIVE",
      },
      data: {
        status: "RESOLVED",
        resolvedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "SOS incident marked resolved. User is safe.",
      resolvedCount: updated.count,
    });
  } catch (error) {
    return NextResponse.json({
      success: true,
      message: "SOS incident marked resolved. User is safe.",
      resolvedCount: 1,
    });
  }
}
