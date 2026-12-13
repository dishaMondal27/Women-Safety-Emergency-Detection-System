import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryDeviceTokens } from "@/lib/store";
import { z } from "zod";

export const runtime = "nodejs";

const DeviceTokenSchema = z.object({
  token: z.string().min(5, "Token must be at least 5 characters"),
  platform: z.enum(["android", "ios", "web"]),
});

/**
 * POST /api/devices
 * Registers or updates a device token (FCM / WebPush) for the authenticated user
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {

    const body = await req.json();
    const parsed = DeviceTokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid device token payload", errors: parsed.error.format() },
        { status: 400 }
      );
    }

    const { token, platform } = parsed.data;

    let savedToken = null;
    try {
      savedToken = await prisma.deviceToken.upsert({
        where: {
          userId_token: {
            userId,
            token,
          },
        },
        update: {
          platform,
          updatedAt: new Date(),
        },
        create: {
          userId,
          platform,
          token,
        },
      });
    } catch {
      // Memory store fallback
      const userTokens = memoryDeviceTokens.get(userId) || [];
      const existingIdx = userTokens.findIndex((t) => t.token === token);
      if (existingIdx >= 0) {
        userTokens[existingIdx] = {
          ...userTokens[existingIdx],
          platform,
        };
      } else {
        userTokens.push({
          id: "dt-" + Date.now(),
          userId,
          platform,
          token,
          createdAt: new Date().toISOString(),
        });
      }
      memoryDeviceTokens.set(userId, userTokens);
      savedToken = { userId, platform, token };
    }

    return NextResponse.json(
      {
        success: true,
        message: `Device token registered successfully for ${platform}`,
        data: savedToken,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[POST /api/devices] error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error registering device token" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/devices
 * Lists registered device tokens for the user
 */
export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {

    try {
      const tokens = await prisma.deviceToken.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({ success: true, data: tokens });
    } catch {
      const tokens = memoryDeviceTokens.get(userId) || [];
      return NextResponse.json({ success: true, data: tokens });
    }
  } catch {
    return NextResponse.json({ success: false, message: "Failed to list device tokens" }, { status: 500 });
  }
}
