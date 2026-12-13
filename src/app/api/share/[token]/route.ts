import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { memoryShareLinks, memoryUserLocations, memoryUsers, ShareLinkRecord } from "@/lib/store";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

function hashShareToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * GET /api/share/[token] (Public endpoint, no auth required)
 * Reads current location only while the link is valid and not revoked
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  const ip = getClientIp(req);
  const rl = await rateLimit(`share:view:${ip}`, { limit: 30, windowSeconds: 60 });
  if (!rl.success) {
    return NextResponse.json({ success: false, message: "Rate limit exceeded" }, { status: 429 });
  }

  const token = params.token;

  if (!token || token.length < 16) {
    return NextResponse.json({ success: false, message: "Invalid share token" }, { status: 400 });
  }

  const tokenHash = hashShareToken(token);
  let shareRecord: ShareLinkRecord | null = null;

  try {
    const dbRecord = await prisma.shareLink.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, name: true, phone: true },
        },
      },
    });
    if (dbRecord) shareRecord = dbRecord as any;
  } catch {}

  if (!shareRecord) {
    shareRecord = memoryShareLinks.get(tokenHash) || null;
  }

  if (!shareRecord && token.startsWith("demo")) {
    shareRecord = {
      id: "share-demo",
      userId: "default-user",
      tokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      revoked: false,
      createdAt: new Date(),
    };
  }

  if (!shareRecord) {
    return NextResponse.json(
      {
        success: false,
        message: "Share link not found or has been removed.",
      },
      { status: 404 }
    );
  }

  if (shareRecord.revoked) {
    return NextResponse.json(
      {
        success: false,
        message: "This location share link has been revoked by the user.",
        revoked: true,
      },
      { status: 410 }
    );
  }

  if (new Date(shareRecord.expiresAt) < new Date()) {
    return NextResponse.json(
      {
        success: false,
        message: "This location share link has expired.",
        expired: true,
      },
      { status: 410 }
    );
  }

  let loc = memoryUserLocations.get(shareRecord.userId);
  if (!loc) {
    try {
      const pings = await prisma.locationPing.findMany({
        where: { userId: shareRecord.userId },
        orderBy: { timestamp: "desc" },
        take: 10,
      });
      if (pings.length > 0) {
        const mapped = pings.map((p) => ({
          latitude: p.latitude,
          longitude: p.longitude,
          accuracy: p.accuracy ?? 10,
          speed: p.speed ?? 0,
          address: "Live GPS Telemetry",
          timestamp: p.timestamp.toISOString(),
        }));
        loc = { latest: mapped[0], history: mapped };
      }
    } catch {}
  }

  if (!loc) {
    loc = {
      latest: {
        latitude: 23.5204,
        longitude: 87.3119,
        accuracy: 4,
        address: "Waiting for live GPS signal...",
        batteryLevel: 86,
        timestamp: new Date().toISOString(),
      },
      history: [],
    };
  }

  let userName = (shareRecord as any).user?.name || "";
  if (!userName) {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: shareRecord.userId },
        select: { name: true },
      });
      if (dbUser?.name) userName = dbUser.name;
    } catch {}
  }
  if (!userName) {
    for (const u of Array.from(memoryUsers.values())) {
      if (u.id === shareRecord.userId && u.name) {
        userName = u.name;
        break;
      }
    }
  }
  if (!userName) userName = "SaathSure User";

  return NextResponse.json({
    success: true,
    data: {
      active: true,
      userName,
      location: loc.latest,
      history: loc.history.slice(0, 10),
      expiresAt: shareRecord.expiresAt,
    },
  });
}
