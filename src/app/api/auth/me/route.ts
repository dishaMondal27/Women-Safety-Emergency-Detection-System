import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryUsers } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { userId, email } = auth.user;

  try {
    let user: any = null;
    try {
      user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          medicalId: true,
          batteryThreshold: true,
          createdAt: true,
        },
      });
    } catch {
      const stored = memoryUsers.get(email);
      if (stored) {
        user = {
          id: stored.id,
          name: stored.name,
          email: stored.email,
          phone: stored.phone || null,
          medicalId: stored.medicalId || null,
          batteryThreshold: stored.batteryThreshold || 15,
          createdAt: stored.createdAt,
        };
      }
    }

    if (!user) {
      // Fallback object for authenticated session
      user = {
        id: userId,
        name: email.split("@")[0] || "User",
        email: email,
        phone: null,
        medicalId: null,
        batteryThreshold: 15,
        createdAt: new Date().toISOString(),
      };
    }

    return NextResponse.json({
      success: true,
      data: { user },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Internal server error fetching user session" },
      { status: 500 }
    );
  }
}
