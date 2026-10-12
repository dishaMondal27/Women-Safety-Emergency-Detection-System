import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  REFRESH_TOKEN_EXPIRY_DAYS,
} from "@/lib/jwt";
import { memoryUsers, memoryRefreshTokens } from "@/lib/store";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

const GENERIC_AUTH_ERROR = "Invalid email or password";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const isDev = process.env.NODE_ENV !== "production";
    const rl = await rateLimit(`auth:login:${ip}`, { limit: isDev ? 30 : 10, windowSeconds: 60 });
    if (!rl.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many login attempts. Please wait 60 seconds before trying again.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parseResult = loginSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: GENERIC_AUTH_ERROR,
        },
        { status: 400 }
      );
    }

    const normalizedEmail = parseResult.data.email.trim().toLowerCase();
    const { password } = parseResult.data;

    let user: any = null;

    try {
      user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    } catch {
      user = memoryUsers.get(normalizedEmail);
    }

    if (!user) {
      // Dummy compare to resist timing attacks
      await bcrypt.compare(
        "dummy-password",
        "$2a$12$e80yq7.o4ZfS7p44w8M19.hX0mFm8jE981m0h8z2b2QZlF3E4G1/u"
      );
      return NextResponse.json(
        {
          success: false,
          message: GENERIC_AUTH_ERROR,
        },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        {
          success: false,
          message: GENERIC_AUTH_ERROR,
        },
        { status: 401 }
      );
    }

    // Generate tokens
    const accessToken = generateAccessToken({ userId: user.id, email: user.email });
    const refreshToken = generateRefreshToken({ userId: user.id, email: user.email });
    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    try {
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    } catch {
      memoryRefreshTokens.set(tokenHash, {
        id: "rt-" + Date.now(),
        userId: user.id,
        tokenHash,
        expiresAt,
        revoked: false,
      });
    }

    const response = NextResponse.json({
      success: true,
      message: "Authentication successful",
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          medicalId: user.medicalId,
          batteryThreshold: user.batteryThreshold,
          createdAt: user.createdAt,
        },
        tokens: {
          accessToken,
          refreshToken,
          tokenType: "Bearer",
        },
      },
    });

    response.cookies.set("saathsure_access", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 15 * 60, // 15 mins
      path: "/",
    });

    response.cookies.set("saathsure_refresh", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    });

    response.cookies.delete("saathsure_mock_user");

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Internal server error during authentication",
      },
      { status: 500 }
    );
  }
}
