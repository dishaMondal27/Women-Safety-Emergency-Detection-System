import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { refreshSchema } from "@/lib/validation";
import {
  generateAccessToken,
  generateRefreshToken,
  generateUnlockToken,
  hashToken,
  verifyRefreshToken,
  verifyUnlockToken,
  REFRESH_TOKEN_EXPIRY_DAYS,
} from "@/lib/jwt";
import { memoryRefreshTokens } from "@/lib/store";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parseResult = refreshSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Refresh token is required",
        },
        { status: 400 }
      );
    }

    const { refreshToken } = parseResult.data;

    // 1. Verify refresh token signature
    let decoded: any;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired refresh token",
        },
        { status: 401 }
      );
    }

    const oldTokenHash = hashToken(refreshToken);

    // 2. Locate token record
    let tokenRecord: any = null;
    try {
      tokenRecord = await prisma.refreshToken.findUnique({
        where: { tokenHash: oldTokenHash },
      });
    } catch {
      tokenRecord = memoryRefreshTokens.get(oldTokenHash);
    }

    if (!tokenRecord || tokenRecord.revoked || new Date(tokenRecord.expiresAt) < new Date()) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired refresh token",
        },
        { status: 401 }
      );
    }

    // 3. Revoke previous refresh token
    try {
      await prisma.refreshToken.update({
        where: { tokenHash: oldTokenHash },
        data: { revoked: true },
      });
    } catch {
      if (tokenRecord) {
        tokenRecord.revoked = true;
      }
    }

    // 4. Issue new token pair
    const newAccessToken = generateAccessToken({
      userId: decoded.userId,
      email: decoded.email,
    });
    const newRefreshToken = generateRefreshToken({
      userId: decoded.userId,
      email: decoded.email,
    });
    const newTokenHash = hashToken(newRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    try {
      await prisma.refreshToken.create({
        data: {
          userId: decoded.userId,
          tokenHash: newTokenHash,
          expiresAt,
        },
      });
    } catch {
      memoryRefreshTokens.set(newTokenHash, {
        id: "rt-" + Date.now(),
        userId: decoded.userId,
        tokenHash: newTokenHash,
        expiresAt,
        revoked: false,
      });
    }

    // Preserve restricted (duress) unlock scope if already set on this session; otherwise grant full scope
    let fullAccess = true;
    const existingUnlock = req.cookies.get("saathsure_unlock")?.value;
    if (existingUnlock) {
      try {
        const parsedUnlock = verifyUnlockToken(existingUnlock);
        if (parsedUnlock.sub === decoded.userId && parsedUnlock.s === 0) {
          fullAccess = false;
        }
      } catch {}
    }

    const response = NextResponse.json({
      success: true,
      message: "Token refreshed successfully",
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        tokenType: "Bearer",
      },
    });

    response.cookies.set("saathsure_access", newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 15 * 60,
      path: "/",
    });

    response.cookies.set("saathsure_refresh", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    response.cookies.set("saathsure_unlock", generateUnlockToken(decoded.userId, fullAccess), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Internal server error during token refresh",
      },
      { status: 500 }
    );
  }
}
