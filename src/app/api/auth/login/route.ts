import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import {
  generateAccessToken,
  generateRefreshToken,
  generateUnlockToken,
  hashToken,
  REFRESH_TOKEN_EXPIRY_DAYS,
} from "@/lib/jwt";
import { memoryUsers, memoryRefreshTokens } from "@/lib/store";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

const GENERIC_AUTH_ERROR = "Invalid email or password";
// Standard cost-10 bcrypt dummy hash to mitigate timing attacks without burning 700ms+ of single-thread CPU
const DUMMY_HASH_COST_10 = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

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

    const rawId = parseResult.data.email.trim();
    const normalizedEmail = rawId.toLowerCase();
    const digitsOnly = rawId.replace(/\D/g, "");
    const { password } = parseResult.data;

    let user: any = null;

    // Fast indexed user lookup with timeout protection against database latency
    const isEmail = rawId.includes("@");
    const dbLookup = isEmail
      ? prisma.user.findUnique({
          where: { email: normalizedEmail },
          select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            phone: true,
            medicalId: true,
            batteryThreshold: true,
            createdAt: true,
          },
        })
      : prisma.user.findFirst({
          where: {
            OR: [
              { phone: rawId },
              { phone: digitsOnly },
              { email: `${digitsOnly}@saathsure.app` },
            ],
          },
          select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            phone: true,
            medicalId: true,
            batteryThreshold: true,
            createdAt: true,
          },
        });

    // 3.5s timeout prevents hanging on connection latency
    const dbTimeout = new Promise<null>((_, reject) =>
      setTimeout(() => reject(new Error("DB_TIMEOUT")), 3500)
    );

    try {
      user = await Promise.race([dbLookup, dbTimeout]);
    } catch {
      user = memoryUsers.get(normalizedEmail);
    }

    if (!user) {
      // Standard cost 10 dummy compare to resist timing attacks (~160ms vs 700ms)
      await bcrypt.compare("dummy-password", DUMMY_HASH_COST_10);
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

    // Save refresh token asynchronously / with timeout so login response is not delayed by an extra roundtrip
    const persistToken = async () => {
      try {
        await Promise.race([
          prisma.refreshToken.create({
            data: {
              userId: user.id,
              tokenHash,
              expiresAt,
            },
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error("RT_TIMEOUT")), 2500)),
        ]);
      } catch {
        memoryRefreshTokens.set(tokenHash, {
          id: "rt-" + Date.now(),
          userId: user.id,
          tokenHash,
          expiresAt,
          revoked: false,
        });
      }
    };
    persistToken().catch(() => {});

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

    response.cookies.set("saathsure_unlock", generateUnlockToken(user.id, true), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });

    response.cookies.set("saathsure_has_session", "1", {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60,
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
