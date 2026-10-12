import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { memoryShareLinks } from "@/lib/store";
import { createShareLinkSchema } from "@/lib/validation";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

function hashShareToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * POST /api/location/share
 * Creates a ShareLink record with random 32-byte token (hashed at rest) and returns public URL
 */
export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const ip = getClientIp(req);
    const rl = await rateLimit(`share:create:${userId}:${ip}`, { limit: 10, windowSeconds: 60 });
    if (!rl.success) {
      return NextResponse.json(
        { success: false, message: "Too many share links created. Please slow down." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parseResult = createShareLinkSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: "Invalid share link parameters", errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const expiresInHours = parseResult.data.expiresInHours;

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashShareToken(rawToken);
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

    const linkId = "share-" + Date.now();
    const shareUrl = `/share/${rawToken}`;

    try {
      await prisma.shareLink.create({
        data: {
          id: linkId,
          userId,
          tokenHash,
          expiresAt,
          revoked: false,
        },
      });
    } catch {
      memoryShareLinks.set(tokenHash, {
        id: linkId,
        userId,
        tokenHash,
        expiresAt,
        revoked: false,
        createdAt: new Date(),
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Live location share link generated",
        data: {
          shareUrl,
          token: rawToken,
          expiresAt: expiresAt.toISOString(),
          expiresInHours,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/location/share
 * Revokes all active share links or specific token for the authenticated user
 */
export async function DELETE(req: NextRequest) {
  const auth = requireUser(req);
  if ("errorResponse" in auth) return auth.errorResponse;
  const userId = auth.user.userId;

  try {
    const body = await req.json().catch(() => ({}));
    const rawToken = body?.token;

    if (rawToken) {
      const tokenHash = hashShareToken(rawToken);
      try {
        await prisma.shareLink.updateMany({
          where: { userId, tokenHash },
          data: { revoked: true },
        });
      } catch {
        const record = memoryShareLinks.get(tokenHash);
        if (record && record.userId === userId) record.revoked = true;
      }
    } else {
      try {
        await prisma.shareLink.updateMany({
          where: { userId },
          data: { revoked: true },
        });
      } catch {
        memoryShareLinks.forEach((record) => {
          if (record.userId === userId) record.revoked = true;
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Live location sharing stopped and revoked successfully.",
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
